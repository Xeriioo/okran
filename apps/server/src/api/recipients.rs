//! Mailing a share or a request link to people, and seeing who it reached.
//!
//! # Why the server sends it
//!
//! A link pasted into a mail program says nothing afterwards. One the server
//! mailed is written for one person, so whoever sent it sees who opened it and
//! who is still expected, and [`crate::mail::remind_ending`] writes to those
//! alone before it ends.
//!
//! # What keeps it from being a way to mail strangers
//!
//! An account that has shown its own address to be real, a daily number of
//! addresses per account, no text of the sender's beyond what the share already
//! says, and `mail.invitations` to switch it off.

use axum::{Json, extract::State, http::StatusCode};
use okran_core::{EmailAddress, Permission};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use utoipa::ToSchema;

use crate::{
    api::{
        REQUESTS_TAG, SHARES_TAG,
        extract::{ApiJson, ApiPath},
        gate::{self, Ticket, Visitor},
        requests,
        rights::{Claim, Deed, claimed},
        tokens::format_timestamp,
    },
    audit::{Actor, Event, Request, Target, action},
    auth::{extract::CurrentUser, throttle::Decision},
    db::repository::{
        recipient::{Recipient, Sent, Step},
        share::{Encryption, Share},
    },
    error::{Error, ErrorCode, Result},
    mail::{Mailed, invite},
    state::AppState,
};

/// The most addresses one call may name.
const MAX_ADDRESSES: usize = 20;

/// Body of `POST /shares/{code}/recipients` and `/requests/{code}/recipients`.
#[derive(Debug, Deserialize, ToSchema)]
pub struct MailLinkRequest {
    /// Who to send the link to, up to 20 addresses. One it was already sent to
    /// gets it again.
    #[schema(example = json!(["camille@example.com"]))]
    pub emails: Vec<String>,
}

/// Somebody a link was mailed to.
#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct RecipientResponse {
    /// Their address.
    #[schema(example = "camille@example.com")]
    pub email: String,
    /// When the mail last went out. `null` when the relay refused it.
    #[schema(example = "2026-12-23T09:00:00Z")]
    pub sent_at: Option<String>,
    /// When they first opened the link.
    #[schema(example = "2026-12-23T09:12:00Z")]
    pub opened_at: Option<String>,
    /// When they first downloaded the share, or answered the request.
    #[schema(example = "2026-12-23T09:14:00Z")]
    pub done_at: Option<String>,
    /// When they were reminded that the link is about to end.
    pub reminded_at: Option<String>,
}

impl From<Recipient> for RecipientResponse {
    fn from(row: Recipient) -> Self {
        Self {
            email: row.email,
            sent_at: row.sent_at.map(format_timestamp),
            opened_at: row.opened_at.map(format_timestamp),
            done_at: row.done_at.map(format_timestamp),
            reminded_at: row.reminded_at.map(format_timestamp),
        }
    }
}

/// Everybody a link was mailed to.
#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct RecipientList {
    /// In the order they were added.
    pub data: Vec<RecipientResponse>,
}

/// Body of `POST /recipients/{token}/events`.
#[derive(Debug, Deserialize, ToSchema)]
pub struct RecipientEventRequest {
    /// `opened`, or `done` once they downloaded the share or answered the
    /// request.
    #[schema(example = "opened")]
    pub kind: String,
}

/// Lists who a share was mailed to.
///
/// # Errors
///
/// `404` when the caller has no share with that code.
#[utoipa::path(
    get,
    path = "/shares/{code}/recipients",
    operation_id = "list_share_recipients",
    tag = SHARES_TAG,
    params(("code" = String, Path, description = "The share's retrieval code")),
    responses(
        (status = 200, description = "Who it was mailed to, and what they did", body = RecipientList),
        (status = 401, description = "Not signed in", body = crate::error::ErrorBody),
        (status = 404, description = "No such share, or it is not the caller's", body = crate::error::ErrorBody),
    ),
    security(("session" = []), ("bearer" = [])),
)]
pub async fn of_share(
    State(state): State<AppState>,
    current: CurrentUser,
    ApiPath(code): ApiPath<String>,
) -> Result<Json<RecipientList>> {
    let share = own_share(&state, &current, &code, Deed::Read).await?;
    listed(&state, Sent::Share(share.id)).await
}

/// Mails a share to people.
///
/// Each gets a link of their own, so the list says who opened it and who
/// downloaded it. Whoever has not is reminded once, a day before it expires.
///
/// The mail never carries what opens a protected share. A password has to reach
/// them another way, and a share whose key is in its link cannot be mailed at
/// all: this server does not have the key.
///
/// # Errors
///
/// `400` for an address that is not one, `403` until the caller has confirmed
/// their own, `404` when they have no share with that code, `409` when the
/// instance does not mail links, `429` past the day's number of addresses.
#[utoipa::path(
    post,
    path = "/shares/{code}/recipients",
    operation_id = "mail_share",
    tag = SHARES_TAG,
    params(("code" = String, Path, description = "The share's retrieval code")),
    request_body = MailLinkRequest,
    responses(
        (status = 200, description = "Everybody it was mailed to, these included. One without `sent_at` was not reached", body = RecipientList),
        (status = 400, description = "An unusable address, or a share that cannot be mailed", body = crate::error::ErrorBody),
        (status = 401, description = "Not signed in", body = crate::error::ErrorBody),
        (status = 403, description = "The caller's own address is not confirmed, or the credential does not carry `shares:create`", body = crate::error::ErrorBody),
        (status = 404, description = "No such share, or it is not the caller's", body = crate::error::ErrorBody),
        (status = 409, description = "This instance does not mail links", body = crate::error::ErrorBody),
        (status = 410, description = "The share has expired, or has no download left", body = crate::error::ErrorBody),
        (status = 429, description = "Too many addresses today", body = crate::error::ErrorBody),
    ),
    security(("session" = []), ("bearer" = [])),
)]
pub async fn mail_share(
    State(state): State<AppState>,
    current: CurrentUser,
    origin: Request,
    ApiPath(code): ApiPath<String>,
    ApiJson(body): ApiJson<MailLinkRequest>,
) -> Result<Json<RecipientList>> {
    let share = own_share(&state, &current, &code, Deed::Append).await?;
    gate::admit(&share, Ticket::Absent)?;
    if share.private {
        return Err(Error::invalid("code", "received")
            .with_message("files received through a request are open to their owner alone"));
    }
    if share.encryption == Some(Encryption::Link) {
        return Err(Error::invalid("code", "key_in_link")
            .with_message("the key of this share is in its link, which the server does not have"));
    }
    let content = state.shares.content_of(&share).await?;
    let count = send(&state, &current, Mailed::Share(&share, &content), body).await?;
    Event::success(action::SHARE_MAIL, Actor::of(&current))
        .on(Target::Share(share.id))
        .with(serde_json::json!({ "recipients": count }))
        .record(&state, &origin)
        .await;
    listed(&state, Sent::Share(share.id)).await
}

/// Lists who a request link was mailed to.
///
/// # Errors
///
/// `404` when the caller has no request with that code.
#[utoipa::path(
    get,
    path = "/requests/{code}/recipients",
    operation_id = "list_request_recipients",
    tag = REQUESTS_TAG,
    params(("code" = String, Path, description = "The request's code")),
    responses(
        (status = 200, description = "Who it was mailed to, and what they did", body = RecipientList),
        (status = 401, description = "Not signed in", body = crate::error::ErrorBody),
        (status = 403, description = "The credential does not carry `shares:read`", body = crate::error::ErrorBody),
        (status = 404, description = "No such request, or it is not the caller's", body = crate::error::ErrorBody),
    ),
    security(("session" = []), ("bearer" = [])),
)]
pub async fn of_request(
    State(state): State<AppState>,
    current: CurrentUser,
    ApiPath(code): ApiPath<String>,
) -> Result<Json<RecipientList>> {
    current.require(Permission::SharesRead)?;
    let request = requests::own(&state, &current, &code).await?;
    listed(&state, Sent::Request(request.id)).await
}

/// Mails a request link to people.
///
/// Each gets a link of their own, so the list says who opened it and who sent
/// something. Whoever has not is reminded once, a day before it ends.
///
/// # Errors
///
/// As `POST /shares/{code}/recipients`.
#[utoipa::path(
    post,
    path = "/requests/{code}/recipients",
    operation_id = "mail_request",
    tag = REQUESTS_TAG,
    params(("code" = String, Path, description = "The request's code")),
    request_body = MailLinkRequest,
    responses(
        (status = 200, description = "Everybody it was mailed to, these included. One without `sent_at` was not reached", body = RecipientList),
        (status = 400, description = "An unusable address", body = crate::error::ErrorBody),
        (status = 401, description = "Not signed in", body = crate::error::ErrorBody),
        (status = 403, description = "The caller's own address is not confirmed, or the credential does not carry `shares:create`", body = crate::error::ErrorBody),
        (status = 404, description = "No such request, or it is not the caller's", body = crate::error::ErrorBody),
        (status = 409, description = "This instance does not mail links", body = crate::error::ErrorBody),
        (status = 410, description = "The request has ended, was closed, or has all it asked for", body = crate::error::ErrorBody),
        (status = 429, description = "Too many addresses today", body = crate::error::ErrorBody),
    ),
    security(("session" = []), ("bearer" = [])),
)]
pub async fn mail_request(
    State(state): State<AppState>,
    current: CurrentUser,
    origin: Request,
    ApiPath(code): ApiPath<String>,
    ApiJson(body): ApiJson<MailLinkRequest>,
) -> Result<Json<RecipientList>> {
    current.require(Permission::SharesCreate)?;
    let request = requests::own(&state, &current, &code).await?;
    requests::still_open(&request)?;
    let count = send(&state, &current, Mailed::Request(&request), body).await?;
    Event::success(action::REQUEST_MAIL, Actor::of(&current))
        .on(Target::Request(request.id))
        .with(serde_json::json!({ "recipients": count }))
        .record(&state, &origin)
        .await;
    listed(&state, Sent::Request(request.id)).await
}

/// Records what the holder of a mailed link did with it.
///
/// Reported by the page, as `POST /shares/{code}/events` is, and worth as much:
/// it tells the sender somebody opened their link and decides nothing. Not by
/// the server when the page is fetched, because mail filters fetch every link
/// they see.
///
/// # Errors
///
/// `400` when `kind` is neither, `429` when the source is asking too often.
/// `204` otherwise, for a token nobody has too.
#[utoipa::path(
    post,
    path = "/recipients/{token}/events",
    operation_id = "record_recipient_event",
    tag = SHARES_TAG,
    params(("token" = String, Path, description = "What the link carries as `to`")),
    request_body = RecipientEventRequest,
    responses(
        (status = 204, description = "Recorded, or nobody has that token"),
        (status = 400, description = "`kind` is not `opened` or `done`", body = crate::error::ErrorBody),
        (status = 429, description = "Too many events from this source", body = crate::error::ErrorBody),
    ),
    security(()),
)]
pub async fn record_event(
    State(state): State<AppState>,
    visitor: Visitor,
    ApiPath(token): ApiPath<String>,
    ApiJson(body): ApiJson<RecipientEventRequest>,
) -> Result<StatusCode> {
    let step = match body.kind.as_str() {
        "opened" => Step::Opened,
        "done" => Step::Done,
        _ => {
            return Err(
                Error::invalid("kind", "one_of").with_message("`kind` must be `opened` or `done`")
            );
        }
    };
    gate::within_lookups(&state, visitor.source())?;
    state
        .recipients
        .reached(&token, step, OffsetDateTime::now_utc())
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

/// The caller's own share. A management token does not do: it identifies a
/// share and not a person, and a mail is from somebody.
async fn own_share(
    state: &AppState,
    current: &CurrentUser,
    code: &str,
    deed: Deed,
) -> Result<Share> {
    let nothing = axum::http::HeaderMap::new();
    match claimed(state, code, deed, Some(current), &nothing).await? {
        (share, Claim::Owner) => Ok(share),
        (_, Claim::Token) => Err(Error::NotFound),
    }
}

/// Mails the link, and returns to how many.
async fn send(
    state: &AppState,
    current: &CurrentUser,
    mailed: Mailed<'_>,
    body: MailLinkRequest,
) -> Result<usize> {
    if state.mailer().is_none() || !state.config().mail.invitations {
        return Err(Error::new(ErrorCode::MailDisabled));
    }
    // Answers go to that address, and so does the blame.
    if current.user.email_verified_at.is_none() {
        return Err(Error::new(ErrorCode::EmailNotVerified));
    }
    let emails = addresses(body.emails)?;
    within_allowance(state, current, emails.len())?;

    let now = OffsetDateTime::now_utc();
    let mut to = Vec::with_capacity(emails.len());
    // One generator for them all: its ids rise, and they are what puts people
    // written to at the same moment in the order they were given.
    let mut ids = ulid::Generator::new();
    for email in &emails {
        let id = ids
            .generate()
            .unwrap_or_else(ulid::Overflow::commit_overflow_random);
        to.push(
            state
                .recipients
                .ensure(id, mailed.sent(), email, now)
                .await?,
        );
    }
    invite(state, mailed, &current.user, &to).await?;
    Ok(to.len())
}

/// The addresses, each once however it was capitalised.
fn addresses(given: Vec<String>) -> Result<Vec<String>> {
    if given.is_empty() {
        return Err(Error::new(ErrorCode::ValueEmpty).with_detail("field", "emails"));
    }
    if given.len() > MAX_ADDRESSES {
        return Err(
            Error::out_of_range("emails", None, u64::try_from(MAX_ADDRESSES).ok())
                .with_message(format!("`emails` holds at most {MAX_ADDRESSES} addresses")),
        );
    }
    let mut emails: Vec<String> = Vec::with_capacity(given.len());
    for raw in given {
        let email = EmailAddress::parse(&raw)?.as_str().to_owned();
        if !emails
            .iter()
            .any(|known| known.eq_ignore_ascii_case(&email))
        {
            emails.push(email);
        }
    }
    Ok(emails)
}

/// Counts these addresses against what the account may write to in a day.
///
/// Each one, whether it was written to before: what this bounds is the mail
/// that leaves, and a stranger's inbox fills up just as well from one address
/// asked twenty times.
fn within_allowance(state: &AppState, current: &CurrentUser, addresses: usize) -> Result<()> {
    let key = current.user.id.to_string();
    let counter = &state.throttles.invitation;
    if let Decision::Deny { retry_after } = counter.check(&key) {
        return Err(Error::TooManyRequests {
            retry_after_secs: retry_after.as_secs(),
        });
    }
    for _ in 0..addresses {
        counter.record_failure(&key);
    }
    Ok(())
}

async fn listed(state: &AppState, of: Sent) -> Result<Json<RecipientList>> {
    let rows = state.recipients.list(of).await?;
    Ok(Json(RecipientList {
        data: rows.into_iter().map(Into::into).collect(),
    }))
}

#[cfg(test)]
mod tests {
    use super::{MAX_ADDRESSES, addresses};

    #[test]
    fn an_address_written_twice_is_mailed_once() {
        let given = vec![
            "Camille@example.org".to_owned(),
            "camille@example.org".to_owned(),
        ];
        assert_eq!(addresses(given).expect("two spellings of one").len(), 1);
    }

    #[test]
    fn no_address_and_too_many_are_refused() {
        assert!(addresses(Vec::new()).is_err());
        let many = (0..=MAX_ADDRESSES).map(|n| format!("p{n}@example.org"));
        assert!(addresses(many.collect()).is_err());
        assert!(addresses(vec!["not an address".to_owned()]).is_err());
    }
}
