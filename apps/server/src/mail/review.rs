//! Telling an account what people said about one of its shares.

use tessera_core::ShareId;
use time::OffsetDateTime;

use super::{Letter, Remarked, Writer, deposit::NoticeError};
use crate::{
    auth::throttle::{Decision, REMARK_NOTICE_DELAY},
    db::repository::share::{Content, Share},
    state::AppState,
};

/// Mails the owner of a share about what is being said of it, in a while.
///
/// Whoever reviews a document says several things about it, so the first one
/// starts the wait and the mail carries all that came meanwhile.
///
/// Returns at once, and does not survive a restart, for the reasons
/// [`super::tell_owner`] gives.
pub fn tell_reviewed(state: &AppState, share: &Share) {
    if state.mailer().is_none() || !state.config().mail.review_notices {
        return;
    }
    let waiting = &state.throttles.remark_notice;
    let key = share.id.to_string();
    if let Decision::Deny { .. } = waiting.check(&key) {
        return;
    }
    waiting.record_failure(&key);

    let state = state.clone();
    let share = share.id;
    // A second early, so the remark that started this is not cut off by the
    // clock.
    let since = OffsetDateTime::now_utc() - time::Duration::seconds(1);
    tokio::spawn(async move {
        tokio::time::sleep(REMARK_NOTICE_DELAY).await;
        if let Err(error) = tell(&state, share, since).await {
            tracing::warn!(%error, %share, "could not mail an account about a review");
        }
    });
}

async fn tell(state: &AppState, id: ShareId, since: OffsetDateTime) -> Result<(), NoticeError> {
    let Some(mailer) = state.mailer().as_ref().clone() else {
        return Ok(());
    };
    if let Some(letter) = letter(state, id, since).await? {
        mailer.send(letter).await?;
    }
    Ok(())
}

/// The mail about what was said since then, or `None` when there is nothing to
/// say or nobody to say it to.
async fn letter(
    state: &AppState,
    id: ShareId,
    since: OffsetDateTime,
) -> Result<Option<Letter>, NoticeError> {
    let Some(share) = state.shares.find_by_id(id).await.map_err(server)? else {
        return Ok(None);
    };
    let Some(owner) = share.user_id else {
        return Ok(None);
    };
    let Some(owner) = state.users.find_by_id(owner).await.map_err(server)? else {
        return Ok(None);
    };
    // As for received files: a stranger sets this off, so only to an address
    // that was shown to be theirs.
    if owner.email_verified_at.is_none() {
        return Ok(None);
    }
    let theirs = owner.id.to_string();
    // Taken back meanwhile, or the owner's own answers: nothing to tell
    let comments: Vec<_> = state
        .reviews
        .comments(id)
        .await
        .map_err(server)?
        .into_iter()
        .filter(|comment| comment.created_at >= since)
        .filter(|comment| comment.user_id.as_deref() != Some(theirs.as_str()))
        .map(|comment| (comment.author, comment.body))
        .collect();
    let verdicts: Vec<_> = state
        .reviews
        .verdicts(id)
        .await
        .map_err(server)?
        .into_iter()
        .filter(|verdict| verdict.decided_at >= since)
        .map(|verdict| (verdict.author, verdict.approved))
        .collect();
    if comments.is_empty() && verdicts.is_empty() {
        return Ok(None);
    }

    let content = state.shares.content_of(&share).await.map_err(server)?;
    let (writer, base) = {
        let config = state.config();
        (
            Writer::of(&config.site),
            config.mail.public_url.trim_end_matches('/').to_owned(),
        )
    };
    let link = format!("{base}/s/{}", share.link_name());
    Ok(Some(writer.reviewed(
        owner.email.as_str(),
        Remarked {
            share: &name_of(&share, &content),
            verdicts: &verdicts,
            comments: &comments,
            link: &link,
        },
    )))
}

/// Its title, else its first file, else its code.
fn name_of(share: &Share, content: &Content) -> String {
    share
        .title
        .clone()
        .or_else(|| content.files().first()?.filename.clone())
        .unwrap_or_else(|| share.code.as_str().to_owned())
}

/// Any repository's failure, as the server's own.
fn server(error: impl Into<crate::error::Error>) -> NoticeError {
    NoticeError::Server(error.into())
}
