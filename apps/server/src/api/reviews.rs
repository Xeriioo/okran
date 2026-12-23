//! What the people a share was sent to say about it: comments, on the share or
//! at a point of one of its files, and whether they approve it.
//!
//! # Who may
//!
//! Whoever can open a share with `reviews` on, proving what they would to
//! download it. An account signs with its username. A visitor gives a name,
//! which nobody checks, and is handed a key with their first word so they can
//! take it back or change their mind; without the key they are somebody new.
//!
//! The owner reads and answers like everybody else, and is the one who may
//! remove what others wrote. They have no verdict: approving one's own work
//! says nothing.
//!
//! # What happens when a file is replaced
//!
//! Comments stay, and one on a file the share no longer has says so by having a
//! `filename` and no `file`. A verdict stays too, marked `outdated`: it was
//! about files that have changed since.

use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode},
};
use serde::{Deserialize, Serialize};
use tessera_core::Permission;
use time::OffsetDateTime;
use utoipa::ToSchema;

use crate::{
    api::{
        SHARES_TAG,
        extract::{ApiJson, ApiPath},
        gate::{self, Visitor},
        requests::MAX_SENDER_NAME,
        rights::{self, Claim, Deed, claimed},
        shares::{checked_label, checked_text},
        tokens::format_timestamp,
    },
    auth::{
        extract::{CurrentUser, MaybeUser},
        secret::Secret,
        throttle::Decision,
    },
    db::repository::{
        review::{Anchor, Comment, Identity, NewComment, Reviewer, Verdict},
        share::{Content, Share},
        webhook,
    },
    error::{Error, ErrorCode, Result},
    state::AppState,
    webhook::Remark,
};

/// Header the key of a visitor who already said something travels in.
const REVIEWER_KEY: &str = "x-reviewer-key";

/// Longest comment, in characters.
const MAX_BODY: usize = 2000;

/// The most comments and verdicts one share may gather.
const MAX_REMARKS: u64 = 1000;

/// The highest page a comment may point at.
const MAX_PAGE: u32 = 100_000;

/// Everything said about a share, as one person sees it.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct ReviewResponse {
    /// Whether the caller owns the share, and so may settle and remove what
    /// anybody wrote.
    pub yours: bool,
    /// How many comments are not resolved, answers not counted.
    pub open_comments: u32,
    /// Everybody's verdict, first come first.
    pub verdicts: Vec<VerdictResponse>,
    /// Every comment, first come first. An answer names its `parent`.
    pub comments: Vec<CommentResponse>,
    /// The `id` of the comment this request added.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub added: Option<String>,
    /// What a visitor is recognised by from now on, to send as
    /// `X-Reviewer-Key`. Only in the answer to the first thing they say.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reviewer_key: Option<String>,
}

/// What somebody decided about a share.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct VerdictResponse {
    /// Who, by username or as they called themselves.
    #[schema(example = "Camille")]
    pub author: String,
    /// `true` when they approved it, `false` when they asked for a change.
    pub approved: bool,
    /// Whether a file was added or replaced since.
    pub outdated: bool,
    /// Whether it is the caller's.
    pub mine: bool,
    /// When they last said so, RFC 3339.
    pub decided_at: String,
}

/// Something somebody said about a share.
#[derive(Debug, Clone, Serialize, Deserialize, ToSchema)]
pub struct CommentResponse {
    /// What to call it to answer, resolve or remove it.
    #[schema(example = "01K1ZQK9V8QF5S3T4M2N6P7R8S")]
    pub id: String,
    /// The comment it answers.
    pub parent: Option<String>,
    /// The `id` of the file it is about. `null` when it is about the share, and
    /// when the share no longer has that file.
    pub file: Option<String>,
    /// What that file was called. Set and with no `file`, it was about an
    /// earlier version.
    #[schema(example = "poster.pdf")]
    pub filename: Option<String>,
    /// The page it points at, from one.
    pub page: Option<u32>,
    /// How far across the picture or the page it points, from 0 to 1.
    pub x: Option<f64>,
    /// How far down, from 0 to 1.
    pub y: Option<f64>,
    /// Who said it, by username or as they called themselves.
    #[schema(example = "Camille")]
    pub author: String,
    /// Whether that is the share's owner.
    pub by_owner: bool,
    /// Whether it is the caller's.
    pub mine: bool,
    /// What they said. May hold line breaks.
    #[schema(example = "The logo is too close to the edge here.")]
    pub body: String,
    /// Whether it has been dealt with.
    pub resolved: bool,
    /// When it was said, RFC 3339.
    pub created_at: String,
}

/// Body of `POST /shares/{code}/comments`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct CommentRequest {
    /// What to say, up to 2000 characters. Line breaks are kept.
    #[schema(example = "The logo is too close to the edge here.")]
    pub body: String,
    /// What the visitor calls themselves. Required without an account, ignored
    /// with one.
    #[serde(default)]
    #[schema(example = "Camille")]
    pub author: Option<String>,
    /// The comment to answer. An answer is about what that one is about, so
    /// none of the fields below go with it.
    #[serde(default)]
    pub parent: Option<String>,
    /// The `id` of the file it is about. Omit for the share as a whole.
    #[serde(default)]
    pub file: Option<String>,
    /// The page of that file, from one.
    #[serde(default)]
    pub page: Option<u32>,
    /// How far across the picture or the page, from 0 to 1. With `y`.
    #[serde(default)]
    pub x: Option<f64>,
    /// How far down, from 0 to 1. With `x`.
    #[serde(default)]
    pub y: Option<f64>,
}

/// Body of `PATCH /shares/{code}/comments/{id}`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct PatchCommentRequest {
    /// Whether it has been dealt with.
    pub resolved: bool,
}

/// Body of `PUT /shares/{code}/verdict`.
#[derive(Debug, Deserialize, ToSchema)]
#[serde(deny_unknown_fields)]
pub struct VerdictRequest {
    /// `true` to approve, `false` to ask for a change.
    pub approved: bool,
    /// What the visitor calls themselves. Required without an account, ignored
    /// with one.
    #[serde(default)]
    #[schema(example = "Camille")]
    pub author: Option<String>,
}

/// Reads what was said about a share.
///
/// Spends no retrieval: a comment hands out nothing of the content.
///
/// # Errors
///
/// `401` without the share's password, `404` when nothing has that code or it
/// takes no comments, `410` when it has ended.
#[utoipa::path(
    get,
    path = "/shares/{code}/review",
    operation_id = "read_review",
    tag = SHARES_TAG,
    params(
        ("code" = String, Path, description = "The share's retrieval code"),
        ("X-Share-Password" = Option<String>, Header, description = "The share's password, if it has one"),
        ("X-Share-Ticket" = Option<String>, Header, description = "Instead of the password, the ticket it was exchanged for"),
        ("X-Reviewer-Key" = Option<String>, Header, description = "The key of a visitor who already said something"),
    ),
    responses(
        (status = 200, description = "Every comment and verdict", body = ReviewResponse),
        (status = 401, description = "The share needs its password", body = crate::error::ErrorBody),
        (status = 403, description = "It is the caller's own, and the credential does not carry `shares:read`", body = crate::error::ErrorBody),
        (status = 404, description = "No share that takes comments has that code", body = crate::error::ErrorBody),
        (status = 410, description = "The share has ended", body = crate::error::ErrorBody),
        (status = 429, description = "Too many lookups or password attempts", body = crate::error::ErrorBody),
    ),
    security((), ("session" = []), ("bearer" = [])),
)]
pub async fn read(
    State(state): State<AppState>,
    MaybeUser(current): MaybeUser,
    ApiPath(code): ApiPath<String>,
    visitor: Visitor,
) -> Result<Json<ReviewResponse>> {
    let caller = Caller::of(&state, &code, current, &visitor).await?;
    let content = state.shares.content_of(&caller.share).await?;
    Ok(Json(caller.sees(&state, &content).await?))
}

/// Comments on a share, or answers a comment.
///
/// # Errors
///
/// `400` for an empty comment, a visitor without a name or a point outside the
/// page, `401` without the share's password, `404` when nothing has that code
/// or it takes no comments, `409` when it has as many as it may, `410` when it
/// has ended, `429` when this source comments too fast.
#[utoipa::path(
    post,
    path = "/shares/{code}/comments",
    operation_id = "add_comment",
    tag = SHARES_TAG,
    params(
        ("code" = String, Path, description = "The share's retrieval code"),
        ("X-Share-Password" = Option<String>, Header, description = "The share's password, if it has one"),
        ("X-Share-Ticket" = Option<String>, Header, description = "Instead of the password, the ticket it was exchanged for"),
        ("X-Reviewer-Key" = Option<String>, Header, description = "The key of a visitor who already said something"),
    ),
    request_body = CommentRequest,
    responses(
        (status = 201, description = "Everything said so far, this included", body = ReviewResponse),
        (status = 400, description = "Nothing said, no name, or a point outside the page", body = crate::error::ErrorBody),
        (status = 401, description = "The share needs its password", body = crate::error::ErrorBody),
        (status = 403, description = "The credential does not carry `shares:create`", body = crate::error::ErrorBody),
        (status = 404, description = "No share that takes comments has that code, or it has no such file or comment", body = crate::error::ErrorBody),
        (status = 409, description = "The share has as many comments as it may", body = crate::error::ErrorBody),
        (status = 410, description = "The share has ended", body = crate::error::ErrorBody),
        (status = 429, description = "Too many comments from this source", body = crate::error::ErrorBody),
    ),
    security((), ("session" = []), ("bearer" = [])),
)]
pub async fn comment(
    State(state): State<AppState>,
    MaybeUser(current): MaybeUser,
    ApiPath(code): ApiPath<String>,
    visitor: Visitor,
    ApiJson(body): ApiJson<CommentRequest>,
) -> Result<(StatusCode, Json<ReviewResponse>)> {
    let mut caller = Caller::of(&state, &code, current, &visitor).await?;
    let text = checked_text(Some(body.body), "body", MAX_BODY)?
        .ok_or_else(|| Error::new(ErrorCode::ValueEmpty).with_detail("field", "body"))?;
    let (reviewer, key) = caller.reviewer(body.author)?;
    let content = state.shares.content_of(&caller.share).await?;
    let point = point(body.x, body.y)?;
    let (parent, anchor) = match body.parent {
        Some(id) => {
            if body.file.is_some() || body.page.is_some() || point.is_some() {
                return Err(Error::new(ErrorCode::ConflictingFields)
                    .with_detail("fields", serde_json::json!(["parent", "file"]))
                    .with_message("an answer is about what the comment it answers is about"));
            }
            (
                Some(answered(&state, &caller.share, &id).await?),
                Anchor::default(),
            )
        }
        None => (None, anchor(&content, body.file, body.page, point)?),
    };
    has_room(&state, &caller.share, &visitor).await?;

    let filename = anchor.filename.clone();
    let added = state
        .reviews
        .add(
            caller.share.id,
            NewComment {
                reviewer: reviewer.clone(),
                parent,
                anchor,
                body: text.clone(),
            },
            OffsetDateTime::now_utc(),
        )
        .await?;
    crate::webhook::announce_remark(
        &state,
        webhook::Event::Commented,
        &caller.share,
        Remark {
            author: &reviewer.name,
            approved: None,
            comment: Some(&text),
            file: filename.as_deref(),
        },
    )
    .await;
    if !caller.owner {
        crate::mail::tell_reviewed(&state, &caller.share);
    }
    let response = ReviewResponse {
        added: Some(added),
        reviewer_key: key,
        ..caller.sees(&state, &content).await?
    };
    Ok((StatusCode::CREATED, Json(response)))
}

/// Marks a comment as dealt with, or opens it again.
///
/// Its author and the share's owner may.
///
/// # Errors
///
/// `400` for an answer, which goes with the comment it answers. `404` when
/// there is no such comment, or it is somebody else's.
#[utoipa::path(
    patch,
    path = "/shares/{code}/comments/{id}",
    operation_id = "update_comment",
    tag = SHARES_TAG,
    params(
        ("code" = String, Path, description = "The share's retrieval code"),
        ("id" = String, Path, description = "The comment's `id`"),
        ("X-Share-Password" = Option<String>, Header, description = "The share's password, if it has one"),
        ("X-Share-Ticket" = Option<String>, Header, description = "Instead of the password, the ticket it was exchanged for"),
        ("X-Reviewer-Key" = Option<String>, Header, description = "The key of the visitor who wrote it"),
    ),
    request_body = PatchCommentRequest,
    responses(
        (status = 200, description = "Everything said so far", body = ReviewResponse),
        (status = 400, description = "It is an answer", body = crate::error::ErrorBody),
        (status = 401, description = "The share needs its password", body = crate::error::ErrorBody),
        (status = 403, description = "The credential does not carry `shares:create`", body = crate::error::ErrorBody),
        (status = 404, description = "No such comment, or it is somebody else's", body = crate::error::ErrorBody),
        (status = 410, description = "The share has ended", body = crate::error::ErrorBody),
        (status = 429, description = "Too many lookups or password attempts", body = crate::error::ErrorBody),
    ),
    security((), ("session" = []), ("bearer" = [])),
)]
pub async fn update(
    State(state): State<AppState>,
    MaybeUser(current): MaybeUser,
    ApiPath((code, id)): ApiPath<(String, String)>,
    visitor: Visitor,
    ApiJson(body): ApiJson<PatchCommentRequest>,
) -> Result<Json<ReviewResponse>> {
    let caller = Caller::of(&state, &code, current, &visitor).await?;
    let comment = caller.may_change(&state, &id).await?;
    if comment.parent_id.is_some() {
        return Err(Error::invalid("resolved", "not_an_answer")
            .with_message("an answer is resolved with the comment it answers"));
    }
    let at = body.resolved.then(OffsetDateTime::now_utc);
    state.reviews.resolve(&comment.id, at).await?;
    let content = state.shares.content_of(&caller.share).await?;
    Ok(Json(caller.sees(&state, &content).await?))
}

/// Removes a comment, with its answers.
///
/// Its author and the share's owner may.
///
/// # Errors
///
/// `404` when there is no such comment, or it is somebody else's.
#[utoipa::path(
    delete,
    path = "/shares/{code}/comments/{id}",
    operation_id = "delete_comment",
    tag = SHARES_TAG,
    params(
        ("code" = String, Path, description = "The share's retrieval code"),
        ("id" = String, Path, description = "The comment's `id`"),
        ("X-Share-Password" = Option<String>, Header, description = "The share's password, if it has one"),
        ("X-Share-Ticket" = Option<String>, Header, description = "Instead of the password, the ticket it was exchanged for"),
        ("X-Reviewer-Key" = Option<String>, Header, description = "The key of the visitor who wrote it"),
    ),
    responses(
        (status = 200, description = "What is left", body = ReviewResponse),
        (status = 401, description = "The share needs its password", body = crate::error::ErrorBody),
        (status = 403, description = "The credential does not carry `shares:create`", body = crate::error::ErrorBody),
        (status = 404, description = "No such comment, or it is somebody else's", body = crate::error::ErrorBody),
        (status = 410, description = "The share has ended", body = crate::error::ErrorBody),
        (status = 429, description = "Too many lookups or password attempts", body = crate::error::ErrorBody),
    ),
    security((), ("session" = []), ("bearer" = [])),
)]
pub async fn remove(
    State(state): State<AppState>,
    MaybeUser(current): MaybeUser,
    ApiPath((code, id)): ApiPath<(String, String)>,
    visitor: Visitor,
) -> Result<Json<ReviewResponse>> {
    let caller = Caller::of(&state, &code, current, &visitor).await?;
    let comment = caller.may_change(&state, &id).await?;
    state.reviews.remove(&comment.id).await?;
    let content = state.shares.content_of(&caller.share).await?;
    Ok(Json(caller.sees(&state, &content).await?))
}

/// Approves a share, or asks for a change. Doing it again changes one's mind.
///
/// # Errors
///
/// `400` for a visitor without a name, and for the share's own owner. The rest
/// as `POST /shares/{code}/comments`.
#[utoipa::path(
    put,
    path = "/shares/{code}/verdict",
    operation_id = "decide_share",
    tag = SHARES_TAG,
    params(
        ("code" = String, Path, description = "The share's retrieval code"),
        ("X-Share-Password" = Option<String>, Header, description = "The share's password, if it has one"),
        ("X-Share-Ticket" = Option<String>, Header, description = "Instead of the password, the ticket it was exchanged for"),
        ("X-Reviewer-Key" = Option<String>, Header, description = "The key of a visitor who already said something"),
    ),
    request_body = VerdictRequest,
    responses(
        (status = 200, description = "Everything said so far, this included", body = ReviewResponse),
        (status = 400, description = "No name, or it is the caller's own share", body = crate::error::ErrorBody),
        (status = 401, description = "The share needs its password", body = crate::error::ErrorBody),
        (status = 403, description = "The credential does not carry `shares:create`", body = crate::error::ErrorBody),
        (status = 404, description = "No share that takes comments has that code", body = crate::error::ErrorBody),
        (status = 409, description = "The share has as many verdicts as it may", body = crate::error::ErrorBody),
        (status = 410, description = "The share has ended", body = crate::error::ErrorBody),
        (status = 429, description = "Too many verdicts from this source", body = crate::error::ErrorBody),
    ),
    security((), ("session" = []), ("bearer" = [])),
)]
pub async fn decide(
    State(state): State<AppState>,
    MaybeUser(current): MaybeUser,
    ApiPath(code): ApiPath<String>,
    visitor: Visitor,
    ApiJson(body): ApiJson<VerdictRequest>,
) -> Result<Json<ReviewResponse>> {
    let mut caller = Caller::of(&state, &code, current, &visitor).await?;
    if caller.owner {
        return Err(Error::invalid("approved", "own_share")
            .with_message("a share is approved by the people it was sent to"));
    }
    let (reviewer, key) = caller.reviewer(body.author)?;
    has_room(&state, &caller.share, &visitor).await?;
    state
        .reviews
        .decide(
            caller.share.id,
            &reviewer,
            body.approved,
            OffsetDateTime::now_utc(),
        )
        .await?;
    crate::webhook::announce_remark(
        &state,
        webhook::Event::Reviewed,
        &caller.share,
        Remark {
            author: &reviewer.name,
            approved: Some(body.approved),
            comment: None,
            file: None,
        },
    )
    .await;
    crate::mail::tell_reviewed(&state, &caller.share);
    let content = state.shares.content_of(&caller.share).await?;
    Ok(Json(ReviewResponse {
        reviewer_key: key,
        ..caller.sees(&state, &content).await?
    }))
}

/// Somebody let through to what is said about a share.
struct Caller {
    share: Share,
    owner: bool,
    current: Option<CurrentUser>,
    /// What they are recognised by. `None` for a visitor who said nothing yet.
    identity: Option<Identity>,
}

impl Caller {
    async fn of(
        state: &AppState,
        code: &str,
        current: Option<CurrentUser>,
        visitor: &Visitor,
    ) -> Result<Self> {
        let account = current.as_ref().map(|user| Identity::User(user.user.id));
        // Without the headers: a management token names a share and not a
        // person, and a comment is from somebody.
        let nothing = HeaderMap::new();
        let own = claimed(state, code, Deed::Read, current.as_ref(), &nothing).await;
        let (share, owner) = match own {
            Ok((share, Claim::Owner)) => (share, true),
            Ok((_, Claim::Token)) => return Err(Error::NotFound),
            Err(error) if error.code() == ErrorCode::NotFound => {
                let share = gate::find(state, code, visitor).await?;
                // Its owner, with a token that may not read shares. Letting
                // them in as a visitor would let them approve their own work.
                if share.user_id.is_some()
                    && share.user_id == current.as_ref().map(|user| user.user.id)
                {
                    return Err(Error::Forbidden);
                }
                if !share.reviews || share.private {
                    return Err(Error::NotFound);
                }
                rights::let_in(state, &share, visitor).await?;
                (share, false)
            }
            Err(error) => return Err(error),
        };
        if !share.reviews {
            return Err(Error::NotFound);
        }
        let identity = account.or_else(|| {
            visitor
                .headers()
                .get(REVIEWER_KEY)
                .and_then(|value| value.to_str().ok())
                .map(|key| Identity::Key(Secret::from_client(key).digest()))
        });
        Ok(Self {
            share,
            owner,
            current,
            identity,
        })
    }

    /// Who signs what they are about to say, and the key to hand a visitor who
    /// had none. From here on the caller is that person.
    fn reviewer(&mut self, name: Option<String>) -> Result<(Reviewer, Option<String>)> {
        if let Some(current) = &self.current {
            current.require(Permission::SharesCreate)?;
            return Ok((
                Reviewer {
                    name: current.user.username.as_str().to_owned(),
                    identity: Identity::User(current.user.id),
                },
                None,
            ));
        }
        let name = checked_label(name, "author", MAX_SENDER_NAME)?
            .ok_or_else(|| Error::new(ErrorCode::ValueEmpty).with_detail("field", "author"))?;
        if let Some(identity) = self.identity.clone() {
            return Ok((Reviewer { name, identity }, None));
        }
        let key = Secret::generate_session();
        let identity = Identity::Key(key.digest());
        self.identity = Some(identity.clone());
        Ok((Reviewer { name, identity }, Some(key.expose().to_owned())))
    }

    fn wrote(&self, user_id: Option<&str>, author_key: Option<&str>) -> bool {
        self.identity
            .as_ref()
            .is_some_and(|identity| identity.wrote(user_id, author_key))
    }

    /// The comment, if it is theirs to settle or remove.
    async fn may_change(&self, state: &AppState, id: &str) -> Result<Comment> {
        if let Some(current) = &self.current {
            current.require(Permission::SharesCreate)?;
        }
        state
            .reviews
            .comment(self.share.id, id)
            .await?
            .filter(|comment| {
                self.owner || self.wrote(comment.user_id.as_deref(), comment.author_key.as_deref())
            })
            .ok_or(Error::NotFound)
    }

    /// Everything said about the share, as they see it.
    async fn sees(&self, state: &AppState, content: &Content) -> Result<ReviewResponse> {
        let comments = state.reviews.comments(self.share.id).await?;
        let verdicts = state.reviews.verdicts(self.share.id).await?;
        let owner = self.share.user_id.map(|id| id.to_string());
        let open = comments
            .iter()
            .filter(|comment| comment.parent_id.is_none() && comment.resolved_at.is_none())
            .count();
        Ok(ReviewResponse {
            yours: self.owner,
            open_comments: u32::try_from(open).unwrap_or(u32::MAX),
            verdicts: verdicts
                .into_iter()
                .map(|verdict| VerdictResponse {
                    outdated: outdated(&verdict, content),
                    mine: self.wrote(verdict.user_id.as_deref(), verdict.author_key.as_deref()),
                    author: verdict.author,
                    approved: verdict.approved,
                    decided_at: format_timestamp(verdict.decided_at),
                })
                .collect(),
            comments: comments
                .into_iter()
                .map(|comment| CommentResponse {
                    by_owner: comment.user_id.is_some() && comment.user_id == owner,
                    mine: self.wrote(comment.user_id.as_deref(), comment.author_key.as_deref()),
                    file: comment
                        .file_id
                        .filter(|id| content.files().iter().any(|file| file.id == *id)),
                    id: comment.id,
                    parent: comment.parent_id,
                    filename: comment.filename,
                    page: comment.page.and_then(|page| u32::try_from(page).ok()),
                    x: comment.x,
                    y: comment.y,
                    author: comment.author,
                    body: comment.body,
                    resolved: comment.resolved_at.is_some(),
                    created_at: format_timestamp(comment.created_at),
                })
                .collect(),
            added: None,
            reviewer_key: None,
        })
    }
}

/// Whether a file came after somebody decided.
pub(crate) fn outdated(verdict: &Verdict, content: &Content) -> bool {
    content
        .files()
        .iter()
        .any(|file| file.created_at > verdict.decided_at)
}

/// The comment an answer goes under.
async fn answered(state: &AppState, share: &Share, id: &str) -> Result<String> {
    let comment = state
        .reviews
        .comment(share.id, id)
        .await?
        .ok_or(Error::NotFound)?;
    // One level: an answer to an answer joins the same conversation.
    Ok(comment.parent_id.unwrap_or(comment.id))
}

fn point(x: Option<f64>, y: Option<f64>) -> Result<Option<(f64, f64)>> {
    let (x, y) = match (x, y) {
        (None, None) => return Ok(None),
        (Some(x), Some(y)) => (x, y),
        _ => {
            return Err(Error::invalid("x", "needs_both").with_message("`x` and `y` go together"));
        }
    };
    // Also what refuses a NaN, which no range contains.
    if !(0.0..=1.0).contains(&x) || !(0.0..=1.0).contains(&y) {
        return Err(Error::out_of_range("x", Some(0), Some(1))
            .with_message("`x` and `y` are fractions of the width and height, from 0 to 1"));
    }
    Ok(Some((x, y)))
}

fn anchor(
    content: &Content,
    file: Option<String>,
    page: Option<u32>,
    point: Option<(f64, f64)>,
) -> Result<Anchor> {
    let Some(id) = file else {
        if page.is_some() || point.is_some() {
            return Err(Error::invalid("file", "required")
                .with_message("a page or a point is one of a file; send `file` too"));
        }
        return Ok(Anchor::default());
    };
    if page.is_some_and(|page| page == 0 || page > MAX_PAGE) {
        return Err(Error::out_of_range(
            "page",
            Some(1),
            Some(u64::from(MAX_PAGE)),
        ));
    }
    let part = content
        .files()
        .iter()
        .find(|part| part.id == id)
        .ok_or(Error::NotFound)?;
    Ok(Anchor {
        file_id: Some(id),
        filename: part.filename.clone(),
        page,
        point,
    })
}

/// Refuses a source that comments too fast, and a share that is full.
async fn has_room(state: &AppState, share: &Share, visitor: &Visitor) -> Result<()> {
    let counter = &state.throttles.remark;
    if let Decision::Deny { retry_after } = counter.check(visitor.source()) {
        return Err(Error::TooManyRequests {
            retry_after_secs: retry_after.as_secs(),
        });
    }
    counter.record_failure(visitor.source());
    if state.reviews.count(share.id).await? >= MAX_REMARKS {
        return Err(Error::new(ErrorCode::ReviewFull).with_detail("max", MAX_REMARKS));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::point;

    #[test]
    fn a_point_is_two_fractions_or_nothing() {
        assert_eq!(point(None, None).expect("no point"), None);
        assert_eq!(
            point(Some(0.0), Some(1.0)).expect("a corner"),
            Some((0.0, 1.0))
        );
        for (x, y) in [
            (Some(0.5), None),
            (Some(1.01), Some(0.5)),
            (Some(0.5), Some(-0.1)),
            (Some(f64::NAN), Some(0.5)),
        ] {
            assert!(point(x, y).is_err(), "{x:?} {y:?}");
        }
    }
}
