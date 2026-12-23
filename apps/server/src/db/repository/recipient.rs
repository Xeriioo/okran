//! People a share or a request link was mailed to.

use okran_core::{RequestId, ShareId};
use sea_orm::{
    ActiveValue::Set, ColumnTrait as _, DatabaseConnection, DbErr, EntityTrait as _,
    QueryFilter as _, QueryOrder as _,
};
use time::OffsetDateTime;

pub use crate::db::entity::recipient::Model as Recipient;
use crate::{
    auth::secret::Secret,
    db::entity::recipient::{self, Entity as RecipientEntity},
};

/// What was mailed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Sent {
    /// A share, to fetch.
    Share(ShareId),
    /// A request link, to answer.
    Request(RequestId),
}

impl Sent {
    fn is(self) -> sea_orm::sea_query::SimpleExpr {
        match self {
            Self::Share(id) => recipient::Column::ShareId.eq(id.to_string()),
            Self::Request(id) => recipient::Column::RequestId.eq(id.to_string()),
        }
    }
}

/// What somebody did with the link they were sent.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Step {
    /// Opened it.
    Opened,
    /// Downloaded the share, or answered the request.
    Done,
}

/// Recipients, as the rest of the server sees them.
#[derive(Debug, Clone)]
pub struct RecipientRepository {
    connection: DatabaseConnection,
}

impl RecipientRepository {
    /// Wraps a connection.
    #[must_use]
    pub const fn new(connection: DatabaseConnection) -> Self {
        Self { connection }
    }

    /// Everybody a link was mailed to, first come first.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the query fails.
    pub async fn list(&self, of: Sent) -> Result<Vec<Recipient>, DbErr> {
        RecipientEntity::find()
            .filter(of.is())
            .order_by_asc(recipient::Column::CreatedAt)
            .order_by_asc(recipient::Column::Id)
            .all(&self.connection)
            .await
    }

    /// The row of this address for this link, made under `id` when there is
    /// none.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if a query fails.
    pub async fn ensure(
        &self,
        id: ulid::Ulid,
        of: Sent,
        email: &str,
        now: OffsetDateTime,
    ) -> Result<Recipient, DbErr> {
        if let Some(known) = self.named(of, email).await? {
            return Ok(known);
        }
        let (share_id, request_id) = match of {
            Sent::Share(id) => (Some(id.to_string()), None),
            Sent::Request(id) => (None, Some(id.to_string())),
        };
        let id = id.to_string();
        let inserted = RecipientEntity::insert(recipient::ActiveModel {
            id: Set(id.clone()),
            share_id: Set(share_id),
            request_id: Set(request_id),
            email: Set(email.to_owned()),
            token: Set(Secret::generate_session().expose().to_owned()),
            sent_at: Set(None),
            opened_at: Set(None),
            done_at: Set(None),
            reminded_at: Set(None),
            created_at: Set(now),
        })
        .exec(&self.connection)
        .await;
        // Two requests naming the same person at once: one of them loses to the
        // unique index, and the row it wanted is there. Anything else is real.
        match self.named(of, email).await? {
            Some(row) => Ok(row),
            None => Err(inserted.err().unwrap_or_else(|| DbErr::RecordNotFound(id))),
        }
    }

    async fn named(&self, of: Sent, email: &str) -> Result<Option<Recipient>, DbErr> {
        RecipientEntity::find()
            .filter(of.is())
            .filter(recipient::Column::Email.eq(email))
            .one(&self.connection)
            .await
    }

    /// Records that the relay took a mail to this person.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the update fails.
    pub async fn sent(&self, id: &str, now: OffsetDateTime) -> Result<(), DbErr> {
        RecipientEntity::update_many()
            .col_expr(recipient::Column::SentAt, now.into())
            .filter(recipient::Column::Id.eq(id))
            .exec(&self.connection)
            .await?;
        Ok(())
    }

    /// Records what the holder of a link did, the first time they do it.
    ///
    /// A token nobody has changes nothing, and is not reported: the answer
    /// would say which tokens exist.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if an update fails.
    pub async fn reached(&self, token: &str, step: Step, now: OffsetDateTime) -> Result<(), DbErr> {
        // Whoever is done with a link has opened it, whatever they reported.
        let columns: &[_] = match step {
            Step::Opened => &[recipient::Column::OpenedAt],
            Step::Done => &[recipient::Column::OpenedAt, recipient::Column::DoneAt],
        };
        for column in columns {
            RecipientEntity::update_many()
                .col_expr(*column, now.into())
                .filter(recipient::Column::Token.eq(token))
                .filter(column.is_null())
                .exec(&self.connection)
                .await?;
        }
        Ok(())
    }

    /// The people still expected for any of these links, who were written to
    /// before `sent_before` and never reminded.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the query fails.
    pub async fn to_remind(
        &self,
        of: Sent,
        sent_before: OffsetDateTime,
    ) -> Result<Vec<Recipient>, DbErr> {
        RecipientEntity::find()
            .filter(of.is())
            .filter(recipient::Column::DoneAt.is_null())
            .filter(recipient::Column::RemindedAt.is_null())
            .filter(recipient::Column::SentAt.lt(sent_before))
            .all(&self.connection)
            .await
    }

    /// Takes a reminder to send, and returns whether it was still there to
    /// take.
    ///
    /// Marked before the mail goes and not after, so a relay that takes the
    /// mail and then drops the connection does not get it again every hour.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the update fails.
    pub async fn claim_reminder(&self, id: &str, now: OffsetDateTime) -> Result<bool, DbErr> {
        let claimed = RecipientEntity::update_many()
            .col_expr(recipient::Column::RemindedAt, now.into())
            .filter(recipient::Column::Id.eq(id))
            .filter(recipient::Column::RemindedAt.is_null())
            .exec(&self.connection)
            .await?;
        Ok(claimed.rows_affected > 0)
    }
}
