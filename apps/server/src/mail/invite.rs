//! Sending a link to people by mail, and reminding them of it once.
//!
//! The server writes the mail, not the sender's own program, so that the link
//! can carry who it was for: whoever sent it sees who opened it and who is
//! still expected, and only those are reminded.

use time::{Duration, OffsetDateTime};

use super::{Asked, Letter, MailError, Shared, Writer};
use crate::{
    db::repository::{
        recipient::{Recipient, Sent},
        request::{FileRequest, Standing},
        share::{Content, Share},
        user::User,
    },
    error::Result,
    state::AppState,
};

/// How long before a link ends its recipients are reminded.
const REMIND_BEFORE: Duration = Duration::hours(24);

/// How long somebody has had the link before they are reminded of it. A share
/// made for one day does not need a second mail an hour after the first.
const AT_LEAST_SINCE: Duration = Duration::hours(24);

/// Links looked at in one pass.
const LINKS_PER_PASS: u64 = 200;

/// What a mail brings.
#[derive(Debug, Clone, Copy)]
pub enum Mailed<'a> {
    /// A share, and what is in it.
    Share(&'a Share, &'a Content),
    /// A request link.
    Request(&'a FileRequest),
}

impl Mailed<'_> {
    /// Which rows of `recipients` are about it.
    #[must_use]
    pub const fn sent(self) -> Sent {
        match self {
            Self::Share(share, _) => Sent::Share(share.id),
            Self::Request(request) => Sent::Request(request.id),
        }
    }

    fn letter(
        self,
        writer: &Writer,
        base: &str,
        sender: &User,
        recipient: &Recipient,
        again: bool,
    ) -> Letter {
        let from = sender.username.as_str();
        let to = recipient.email.as_str();
        let token = &recipient.token;
        let letter = match self {
            Self::Share(share, content) => {
                let files: Vec<_> = content
                    .files()
                    .iter()
                    .map(|file| (file.filename.clone().unwrap_or_default(), file.size_bytes))
                    .collect();
                writer.shared(
                    to,
                    Shared {
                        sender: from,
                        title: share.title.as_deref(),
                        message: share.message.as_deref(),
                        files: &files,
                        has_password: share.needs_password(),
                        expires_at: share.expires_at,
                        link: &format!("{base}/s/{}?to={token}", share.link_name()),
                        again,
                    },
                )
            }
            Self::Request(request) => writer.asked(
                to,
                Asked {
                    sender: from,
                    title: &request.title,
                    message: request.message.as_deref(),
                    items: &request.items,
                    has_password: request.password_hash.is_some(),
                    expires_at: request.expires_at,
                    link: &format!("{base}/r/{}?to={token}", request.code),
                    again,
                },
            ),
        };
        Letter {
            // An answer is for the person who sent the link, not the instance.
            reply_to: Some(sender.email.as_str().to_owned()),
            ..letter
        }
    }
}

/// Mails a link to each of these people, all at once.
///
/// A mail the relay refuses is logged and leaves its row as it was, so the
/// sender sees who was not reached and can try them again.
///
/// # Errors
///
/// When a database write fails.
pub async fn invite(
    state: &AppState,
    mailed: Mailed<'_>,
    sender: &User,
    to: &[Recipient],
) -> Result<()> {
    let mut sending = tokio::task::JoinSet::new();
    let Some(relay) = state.mailer().as_ref().clone() else {
        return Ok(());
    };
    let (writer, base) = written_by(state);
    for recipient in to {
        // Somebody written to before is being asked a second time.
        let again = recipient.sent_at.is_some();
        let letter = mailed.letter(&writer, &base, sender, recipient, again);
        let relay = relay.clone();
        let id = recipient.id.clone();
        sending.spawn(async move { (id, relay.send(letter).await) });
    }
    while let Some(finished) = sending.join_next().await {
        let Ok((id, outcome)) = finished else {
            continue;
        };
        match outcome {
            Ok(()) => {
                state
                    .recipients
                    .sent(&id, OffsetDateTime::now_utc())
                    .await?;
            }
            Err(error) => refused(&id, &error),
        }
    }
    Ok(())
}

/// Reminds the people still expected for every link about to end.
///
/// Once each: the row remembers. Extending the link afterwards does not start
/// this over, and the sender can always write to them again by hand.
///
/// # Errors
///
/// When a query fails.
pub async fn remind_ending(state: &AppState, now: OffsetDateTime) -> Result<u64> {
    if state.mailer().is_none() || !state.config().mail.invitations {
        return Ok(0);
    }
    let until = now.saturating_add(REMIND_BEFORE);
    let mut count = 0_u64;

    let requests = state
        .requests
        .ending_between(now, until, LINKS_PER_PASS)
        .await?;
    for request in &requests {
        if request.standing_at(now) != Standing::Open {
            continue;
        }
        let mailed = Mailed::Request(request);
        count = count.saturating_add(remind(state, mailed, request.user_id, now).await?);
    }

    let shares = state
        .shares
        .mailed_ending_between(now, until, LINKS_PER_PASS)
        .await?;
    for share in &shares {
        let Some(owner) = share.user_id else {
            continue;
        };
        if share
            .use_limit
            .is_some_and(|limit| share.use_count >= limit)
        {
            continue;
        }
        let content = state.shares.content_of(share).await?;
        let mailed = Mailed::Share(share, &content);
        count = count.saturating_add(remind(state, mailed, owner, now).await?);
    }
    Ok(count)
}

async fn remind(
    state: &AppState,
    mailed: Mailed<'_>,
    owner: tessera_core::UserId,
    now: OffsetDateTime,
) -> Result<u64> {
    let waiting = state
        .recipients
        .to_remind(mailed.sent(), now.saturating_sub(AT_LEAST_SINCE))
        .await?;
    if waiting.is_empty() {
        return Ok(0);
    }
    // An account that can no longer sign in does not write to anybody.
    let Some(sender) = state
        .users
        .find_by_id(owner)
        .await?
        .filter(|owner| owner.state.may_sign_in())
    else {
        return Ok(0);
    };
    let Some(relay) = state.mailer().as_ref().clone() else {
        return Ok(0);
    };
    let (writer, base) = written_by(state);
    let mut count = 0_u64;
    for recipient in &waiting {
        if !state.recipients.claim_reminder(&recipient.id, now).await? {
            continue;
        }
        let letter = mailed.letter(&writer, &base, &sender, recipient, true);
        match relay.send(letter).await {
            Ok(()) => count = count.saturating_add(1),
            Err(error) => refused(&recipient.id, &error),
        }
    }
    Ok(count)
}

/// The address is somebody's, so the log names the row instead.
fn refused(recipient: &str, error: &MailError) {
    tracing::warn!(%error, recipient, "could not mail a link");
}

fn written_by(state: &AppState) -> (Writer, String) {
    let config = state.config();
    (
        Writer::of(&config.site),
        config.mail.public_url.trim_end_matches('/').to_owned(),
    )
}
