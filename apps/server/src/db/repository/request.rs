//! Request links: how somebody without an account sends files to somebody who
//! has one.
//!
//! # A place is claimed before the bytes arrive
//!
//! `max_deposits` could be checked when a deposit becomes a share, and a sender
//! would then be told "somebody was faster" after an hour of uploading. So the
//! place is taken at the start: when `POST /shares` is accepted, or when a
//! resumable session opens. The session carries it until the share exists.
//!
//! The price is that a place can be held by an upload nobody finishes. It is
//! given back when that upload is over: at once when a direct upload fails or
//! the sender takes a deposit back, and when the session's row goes for an
//! abandoned one, which `share.upload_session_ttl_hours` bounds. Deleting that
//! row is what decides who gives it back, so it happens once.
//!
//! A claim outlives the request's end. Expiring or closing a link stops new
//! senders; whoever was let in may finish.

use std::collections::HashMap;

use sea_orm::{
    ActiveValue::Set,
    ColumnTrait as _, Condition, DatabaseConnection, EntityTrait as _, PaginatorTrait as _,
    QueryFilter as _, QueryOrder as _, QuerySelect as _,
    sea_query::{Expr, ExprTrait as _},
};
use tessera_core::{RequestId, RetrievalCode, UserId};
use time::OffsetDateTime;

use crate::db::{
    entity::request::{self, Entity as RequestEntity},
    repository::{share::Change, user::CorruptRow},
};

/// A request link, in domain terms.
///
/// Not named `Request`: that is what an HTTP handler has in its other hand.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileRequest {
    /// Stable identifier.
    pub id: RequestId,
    /// How a person refers to it, in `/r/{code}`.
    pub code: RetrievalCode,
    /// Who asked, and who owns what arrives.
    pub user_id: UserId,
    /// What is being asked for.
    pub title: String,
    /// A few words shown with it.
    pub message: Option<String>,
    /// Argon2 hash of its password, if it has one.
    pub password_hash: Option<String>,
    /// How many deposits it accepts, or `None` for no limit.
    pub max_deposits: Option<u32>,
    /// How many places have been claimed.
    pub deposit_count: u32,
    /// The largest file it accepts, or `None` when only its owner's ceilings
    /// apply.
    pub max_file_bytes: Option<u64>,
    /// What it expects, by name: "Passport", "Proof of address". Empty when it
    /// asks for files in general.
    pub items: Vec<String>,
    /// The file extensions it takes, lowercase and without a dot. Empty for any.
    pub accepts: Vec<String>,
    /// When its owner closed it.
    pub closed_at: Option<OffsetDateTime>,
    /// When it stops accepting anything.
    pub expires_at: OffsetDateTime,
    /// When it was made.
    pub created_at: OffsetDateTime,
    /// When it last changed.
    pub updated_at: OffsetDateTime,
}

/// Whether a request still accepts deposits, and why not when it does not.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Standing {
    /// It does.
    Open,
    /// It is past its expiry.
    Expired,
    /// Its owner closed it.
    Closed,
    /// Every place is taken.
    Full,
}

impl FileRequest {
    /// Whether it accepts deposits at `now`.
    #[must_use]
    pub fn standing_at(&self, now: OffsetDateTime) -> Standing {
        if now >= self.expires_at {
            Standing::Expired
        } else if self.closed_at.is_some() {
            Standing::Closed
        } else if self.remaining() == Some(0) {
            Standing::Full
        } else {
            Standing::Open
        }
    }

    /// How many more deposits it accepts, or `None` for no limit.
    #[must_use]
    pub fn remaining(&self) -> Option<u32> {
        self.max_deposits
            .map(|most| most.saturating_sub(self.deposit_count))
    }

    fn from_model(model: request::Model) -> Result<Self, CorruptRow> {
        let id = model.id.clone();
        let fail = move |source| CorruptRow { id, source };
        Ok(Self {
            id: RequestId::parse(&model.id).map_err(fail.clone())?,
            code: RetrievalCode::parse(&model.code).map_err(fail.clone())?,
            user_id: UserId::parse(&model.user_id).map_err(fail)?,
            title: model.title,
            message: model.message,
            password_hash: model.password_hash,
            // Only ever written from an unsigned figure, so a negative one is
            // a row nothing here produced; reading it as none is the strict
            // answer for a limit.
            max_deposits: model
                .max_deposits
                .map(|most| u32::try_from(most).unwrap_or(0)),
            deposit_count: u32::try_from(model.deposit_count).unwrap_or(0),
            max_file_bytes: model
                .max_file_bytes
                .map(|bytes| u64::try_from(bytes).unwrap_or(0)),
            items: listed(model.items.as_deref()),
            accepts: listed(model.accepts.as_deref()),
            closed_at: model.closed_at,
            expires_at: model.expires_at,
            created_at: model.created_at,
            updated_at: model.updated_at,
        })
    }
}

/// What an owner wants different about a request.
#[derive(Debug, Clone, Default)]
pub struct RequestChanges {
    /// What is being asked for. Never cleared, so not a [`Change`].
    pub title: Option<String>,
    /// The words shown with it.
    pub message: Change<String>,
    /// The hash of its password.
    pub password_hash: Change<String>,
    /// How many deposits it accepts in all.
    pub max_deposits: Change<u32>,
    /// The largest file it accepts.
    pub max_file_bytes: Change<u64>,
    /// What it expects. Empty to ask for files in general.
    pub items: Option<Vec<String>>,
    /// The extensions it takes. Empty for any.
    pub accepts: Option<Vec<String>>,
    /// Closed, or opened again.
    pub closed: Option<bool>,
    /// When it ends. It always does.
    pub expires_at: Option<OffsetDateTime>,
}

/// Anything that can go wrong reading or writing a request.
#[derive(Debug, thiserror::Error)]
pub enum RequestRepositoryError {
    /// The database refused the operation.
    #[error(transparent)]
    Database(#[from] sea_orm::DbErr),

    /// A stored row does not satisfy today's rules.
    #[error(transparent)]
    Corrupt(#[from] CorruptRow),
}

/// Requests, as the rest of the server sees them.
#[derive(Debug, Clone)]
pub struct RequestRepository {
    connection: DatabaseConnection,
}

fn count_column(value: u32) -> i32 {
    i32::try_from(value).unwrap_or(i32::MAX)
}

/// A list as its column holds it: JSON, and `NULL` for an empty one.
fn list_column(values: &[String]) -> Option<String> {
    (!values.is_empty()).then(|| serde_json::Value::from(values).to_string())
}

/// Reads one back. A column nothing here wrote reads as no list.
fn listed(column: Option<&str>) -> Vec<String> {
    column
        .and_then(|json| serde_json::from_str(json).ok())
        .unwrap_or_default()
}

fn bytes_column(value: u64) -> i64 {
    i64::try_from(value).unwrap_or(i64::MAX)
}

impl RequestRepository {
    /// Wraps a connection.
    #[must_use]
    pub const fn new(connection: DatabaseConnection) -> Self {
        Self { connection }
    }

    /// Stores a new request.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the insert fails, including when
    /// the code is already taken.
    pub async fn insert(&self, request: &FileRequest) -> Result<(), RequestRepositoryError> {
        RequestEntity::insert(request::ActiveModel {
            id: Set(request.id.to_string()),
            code: Set(request.code.as_str().to_owned()),
            user_id: Set(request.user_id.to_string()),
            title: Set(request.title.clone()),
            message: Set(request.message.clone()),
            password_hash: Set(request.password_hash.clone()),
            max_deposits: Set(request.max_deposits.map(count_column)),
            deposit_count: Set(count_column(request.deposit_count)),
            max_file_bytes: Set(request.max_file_bytes.map(bytes_column)),
            items: Set(list_column(&request.items)),
            accepts: Set(list_column(&request.accepts)),
            closed_at: Set(request.closed_at),
            expires_at: Set(request.expires_at),
            created_at: Set(request.created_at),
            updated_at: Set(request.updated_at),
        })
        .exec(&self.connection)
        .await?;
        Ok(())
    }

    /// Finds a request by the code in its link.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the query fails or the row is not
    /// usable.
    pub async fn find_by_code(
        &self,
        code: &RetrievalCode,
    ) -> Result<Option<FileRequest>, RequestRepositoryError> {
        let model = RequestEntity::find()
            .filter(request::Column::Code.eq(code.as_str()))
            .one(&self.connection)
            .await?;
        Ok(model.map(FileRequest::from_model).transpose()?)
    }

    /// Finds a request by its identifier.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the query fails or the row is not
    /// usable.
    pub async fn find_by_id(
        &self,
        id: RequestId,
    ) -> Result<Option<FileRequest>, RequestRepositoryError> {
        let model = RequestEntity::find_by_id(id.to_string())
            .one(&self.connection)
            .await?;
        Ok(model.map(FileRequest::from_model).transpose()?)
    }

    /// The code and title of each of these, for a page of deposits.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the query fails or a row is not
    /// usable.
    pub async fn labels_of(
        &self,
        ids: &[RequestId],
    ) -> Result<HashMap<RequestId, (String, String)>, RequestRepositoryError> {
        if ids.is_empty() {
            return Ok(HashMap::new());
        }
        let rows: Vec<(String, String, String)> = RequestEntity::find()
            .select_only()
            .column(request::Column::Id)
            .column(request::Column::Code)
            .column(request::Column::Title)
            .filter(request::Column::Id.is_in(ids.iter().map(ToString::to_string)))
            .into_tuple()
            .all(&self.connection)
            .await?;
        rows.into_iter()
            .map(|(id, code, title)| {
                let parsed = RequestId::parse(&id).map_err(|source| CorruptRow { id, source })?;
                Ok((parsed, (code, title)))
            })
            .collect()
    }

    /// An account's requests, newest first, a page at a time.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the query fails or a row is not
    /// usable.
    pub async fn list_for_user(
        &self,
        user_id: UserId,
        limit: u64,
        offset: u64,
    ) -> Result<Vec<FileRequest>, RequestRepositoryError> {
        RequestEntity::find()
            .filter(request::Column::UserId.eq(user_id.to_string()))
            .order_by_desc(request::Column::CreatedAt)
            // Breaks a tie the way a reader expects; see the listing of shares.
            .order_by_desc(request::Column::Id)
            .limit(limit)
            .offset(offset)
            .all(&self.connection)
            .await?
            .into_iter()
            .map(|model| FileRequest::from_model(model).map_err(Into::into))
            .collect()
    }

    /// How many requests an account has.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the query fails.
    pub async fn count_for_user(&self, user_id: UserId) -> Result<u64, RequestRepositoryError> {
        Ok(RequestEntity::find()
            .filter(request::Column::UserId.eq(user_id.to_string()))
            .count(&self.connection)
            .await?)
    }

    /// Rewrites what the owner named and nothing else, in one statement.
    ///
    /// Returns whether the request was there.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the update fails.
    pub async fn update(
        &self,
        id: RequestId,
        changes: RequestChanges,
        now: OffsetDateTime,
    ) -> Result<bool, RequestRepositoryError> {
        let mut update = RequestEntity::update_many()
            .col_expr(request::Column::UpdatedAt, now.into())
            .filter(request::Column::Id.eq(id.to_string()));
        if let Some(title) = changes.title {
            update = update.col_expr(request::Column::Title, title.into());
        }
        if let Change::Set(message) = changes.message {
            update = update.col_expr(request::Column::Message, message.into());
        }
        if let Change::Set(hash) = changes.password_hash {
            update = update.col_expr(request::Column::PasswordHash, hash.into());
        }
        if let Change::Set(most) = changes.max_deposits {
            update = update.col_expr(request::Column::MaxDeposits, most.map(count_column).into());
        }
        if let Change::Set(bytes) = changes.max_file_bytes {
            update = update.col_expr(
                request::Column::MaxFileBytes,
                bytes.map(bytes_column).into(),
            );
        }
        if let Some(items) = changes.items {
            update = update.col_expr(request::Column::Items, list_column(&items).into());
        }
        if let Some(accepts) = changes.accepts {
            update = update.col_expr(request::Column::Accepts, list_column(&accepts).into());
        }
        if let Some(closed) = changes.closed {
            update = update.col_expr(request::Column::ClosedAt, closed.then_some(now).into());
        }
        if let Some(at) = changes.expires_at {
            update = update.col_expr(request::Column::ExpiresAt, at.into());
        }
        Ok(update.exec(&self.connection).await?.rows_affected > 0)
    }

    /// Takes one of a request's places. `false` when it accepts no more.
    ///
    /// One statement for the reason retrievals are counted in one: two senders
    /// arriving together at the last place must not both be let in, and
    /// comparing before writing leaves that open however careful the handler
    /// is.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the update fails.
    pub async fn claim(
        &self,
        id: RequestId,
        now: OffsetDateTime,
    ) -> Result<bool, RequestRepositoryError> {
        let claimed = RequestEntity::update_many()
            .col_expr(
                request::Column::DepositCount,
                Expr::col(request::Column::DepositCount).add(1),
            )
            .filter(request::Column::Id.eq(id.to_string()))
            .filter(request::Column::ClosedAt.is_null())
            .filter(request::Column::ExpiresAt.gt(now))
            .filter(
                Condition::any()
                    .add(request::Column::MaxDeposits.is_null())
                    .add(
                        Expr::col(request::Column::DepositCount)
                            .lt(Expr::col(request::Column::MaxDeposits)),
                    ),
            )
            .exec(&self.connection)
            .await?;
        Ok(claimed.rows_affected > 0)
    }

    /// Gives a place back. Nothing happens when the request is gone.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the update fails.
    pub async fn release(&self, id: RequestId) -> Result<(), RequestRepositoryError> {
        RequestEntity::update_many()
            .col_expr(
                request::Column::DepositCount,
                Expr::col(request::Column::DepositCount).sub(1),
            )
            .filter(request::Column::Id.eq(id.to_string()))
            .filter(request::Column::DepositCount.gt(0))
            .exec(&self.connection)
            .await?;
        Ok(())
    }

    /// The requests still open that end between `now` and `until`.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the query fails or a row is not
    /// usable.
    pub async fn ending_between(
        &self,
        now: OffsetDateTime,
        until: OffsetDateTime,
        most: u64,
    ) -> Result<Vec<FileRequest>, RequestRepositoryError> {
        RequestEntity::find()
            .filter(request::Column::ClosedAt.is_null())
            .filter(request::Column::ExpiresAt.gt(now))
            .filter(request::Column::ExpiresAt.lte(until))
            .order_by_asc(request::Column::ExpiresAt)
            .limit(most)
            .all(&self.connection)
            .await?
            .into_iter()
            .map(|model| FileRequest::from_model(model).map_err(Into::into))
            .collect()
    }

    /// Deletes a request. What came through it stays, and stays private.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the delete fails.
    pub async fn delete(&self, id: RequestId) -> Result<(), RequestRepositoryError> {
        RequestEntity::delete_by_id(id.to_string())
            .exec(&self.connection)
            .await?;
        Ok(())
    }

    /// Deletes the requests that expired before `cutoff`.
    ///
    /// Kept a while after they end for the reason a dead share is: the link can
    /// still say that it is over instead of that it never was.
    ///
    /// # Errors
    ///
    /// Returns [`RequestRepositoryError`] if the delete fails.
    pub async fn delete_expired_before(
        &self,
        cutoff: OffsetDateTime,
    ) -> Result<u64, RequestRepositoryError> {
        Ok(RequestEntity::delete_many()
            .filter(request::Column::ExpiresAt.lt(cutoff))
            .exec(&self.connection)
            .await?
            .rows_affected)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(max_deposits: Option<u32>, deposit_count: u32) -> FileRequest {
        let now = OffsetDateTime::UNIX_EPOCH;
        FileRequest {
            id: RequestId::generate(),
            code: RetrievalCode::parse("0ZPQ4M7K").expect("a code"),
            user_id: UserId::generate(),
            title: "Photos".to_owned(),
            message: None,
            password_hash: None,
            max_deposits,
            deposit_count,
            max_file_bytes: None,
            items: Vec::new(),
            accepts: Vec::new(),
            closed_at: None,
            expires_at: now.saturating_add(time::Duration::HOUR),
            created_at: now,
            updated_at: now,
        }
    }

    #[test]
    fn each_way_a_request_ends_has_its_own_name() {
        let now = OffsetDateTime::UNIX_EPOCH;
        assert_eq!(request(None, 500).standing_at(now), Standing::Open);
        assert_eq!(request(Some(2), 1).standing_at(now), Standing::Open);
        assert_eq!(request(Some(2), 2).standing_at(now), Standing::Full);

        let closed = FileRequest {
            closed_at: Some(now),
            ..request(None, 0)
        };
        assert_eq!(closed.standing_at(now), Standing::Closed);
        assert_eq!(
            closed.standing_at(closed.expires_at),
            Standing::Expired,
            "an ended request stays ended when it is opened again"
        );
    }

    /// Lowering the limit under what has arrived must read as full, not wrap.
    #[test]
    fn a_limit_lowered_below_the_count_leaves_no_room() {
        assert_eq!(request(Some(1), 3).remaining(), Some(0));
    }
}
