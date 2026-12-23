//! Telling an account that files arrived through one of its request links.

use std::time::Duration;

use tessera_core::ShareId;

use super::{MailError, Received, Writer};
use crate::{
    auth::throttle::Decision,
    db::repository::share::{Content, Share},
    state::AppState,
};

/// How often a delivery is looked at while it may still be growing.
const LOOK_EVERY: Duration = Duration::from_secs(20);

/// Looks before it is mailed as it stands: two hours, for a sender whose last
/// file is very large or who left the page open.
const MOST_LOOKS: u32 = 360;

/// Mails the owner of a delivery about it, once it is complete.
///
/// A delivery of several files starts as a share with the first one and grows,
/// so this waits until nothing more is on its way: one mail about nine photos,
/// not nine mails.
///
/// Returns at once; the waiting happens in the background and does not survive
/// a restart. The files are on the owner's page either way, and a mail missed
/// then is not worth a table of its own.
pub fn tell_owner(state: &AppState, share: &Share) {
    if state.mailer().is_none() || !state.config().mail.deposit_notices {
        return;
    }
    let state = state.clone();
    let share = share.id;
    tokio::spawn(async move {
        if let Err(error) = tell_once_complete(&state, share).await {
            tracing::warn!(%error, %share, "could not mail an account about received files");
        }
    });
}

/// Why a notice was not sent.
#[derive(Debug, thiserror::Error)]
pub(super) enum NoticeError {
    #[error(transparent)]
    Server(#[from] crate::error::Error),
    #[error(transparent)]
    Mail(#[from] MailError),
}

async fn tell_once_complete(state: &AppState, id: ShareId) -> Result<(), NoticeError> {
    let mut seen = None;
    for _ in 0..MOST_LOOKS {
        tokio::time::sleep(LOOK_EVERY).await;
        // Taken back by its sender, or already deleted by its owner
        let Some(share) = state.shares.find_by_id(id).await.map_err(server)? else {
            return Ok(());
        };
        let content = state.shares.content_of(&share).await.map_err(server)?;
        let growing =
            content.awaiting_scan() || state.uploads.any_into(id).await.map_err(server)?;
        let files = files_of(content);
        if !growing && seen == Some(files.len()) {
            return tell(state, &share, &files).await;
        }
        seen = Some(files.len());
    }
    Ok(())
}

fn files_of(content: Content) -> Vec<(String, u64)> {
    match content {
        Content::Files(files) => files
            .into_iter()
            .map(|file| (file.filename.unwrap_or_default(), file.size_bytes))
            .collect(),
        Content::Text(_) | Content::Gone => Vec::new(),
    }
}

async fn tell(state: &AppState, share: &Share, files: &[(String, u64)]) -> Result<(), NoticeError> {
    // Switched off by the scanner: nothing there to go and open. Opened
    // already: the owner was on the page before the mail was.
    if files.is_empty() || share.disabled_at.is_some() || share.last_accessed_at.is_some() {
        return Ok(());
    }
    let (Some(owner), Some(request)) = (share.user_id, share.request_id) else {
        return Ok(());
    };
    let Some(request) = state.requests.find_by_id(request).await.map_err(server)? else {
        return Ok(());
    };
    let Some(owner) = state.users.find_by_id(owner).await.map_err(server)? else {
        return Ok(());
    };
    // An account can give any address as its own. Until it is proven, mail
    // that a stranger can set off must not go there.
    if owner.email_verified_at.is_none() {
        return Ok(());
    }
    // The link is public, so whoever has it decides how often this runs.
    let key = request.id.to_string();
    if let Decision::Deny { .. } = state.throttles.notice.check(&key) {
        return Ok(());
    }
    state.throttles.notice.record_failure(&key);

    let Some(mailer) = state.mailer().as_ref().clone() else {
        return Ok(());
    };
    let (writer, base) = {
        let config = state.config();
        (
            Writer::of(&config.site),
            config.mail.public_url.trim_end_matches('/').to_owned(),
        )
    };
    let link = format!("{base}/received?request={}", request.code);
    let letter = writer.received(
        owner.email.as_str(),
        Received {
            request: &request.title,
            sender: share.sender_name.as_deref(),
            files,
            link: &link,
        },
    );
    mailer.send(letter).await?;
    Ok(())
}

/// Any repository's failure, as the server's own.
fn server(error: impl Into<crate::error::Error>) -> NoticeError {
    NoticeError::Server(error.into())
}
