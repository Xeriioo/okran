//! What people said about a share, and whether they approved it.

use std::collections::HashMap;

use sea_orm::{
    ActiveValue::Set, ColumnTrait as _, Condition, DatabaseConnection, DbErr, EntityTrait as _,
    PaginatorTrait as _, QueryFilter as _, QueryOrder as _,
};
use tessera_core::{ShareId, UserId};
use time::OffsetDateTime;

pub use crate::db::entity::{share_comment::Model as Comment, share_verdict::Model as Verdict};
use crate::db::entity::{
    share_comment::{self, Entity as CommentEntity},
    share_verdict::{self, Entity as VerdictEntity},
};

/// What tells one reviewer from another.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Identity {
    /// An account.
    User(UserId),
    /// A visitor, by the digest of the key they were given.
    Key(String),
}

impl Identity {
    /// Whether a row carrying these two columns is theirs.
    #[must_use]
    pub fn wrote(&self, user_id: Option<&str>, author_key: Option<&str>) -> bool {
        match self {
            Self::User(id) => user_id == Some(id.to_string().as_str()),
            Self::Key(digest) => author_key == Some(digest.as_str()),
        }
    }

    fn columns(&self) -> (Option<String>, Option<String>) {
        match self {
            Self::User(id) => (Some(id.to_string()), None),
            Self::Key(digest) => (None, Some(digest.clone())),
        }
    }
}

/// Whoever comments or decides.
#[derive(Debug, Clone)]
pub struct Reviewer {
    /// What they are called.
    pub name: String,
    /// What they are recognised by.
    pub identity: Identity,
}

/// What a comment points at.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Anchor {
    /// The file.
    pub file_id: Option<String>,
    /// What it is called now.
    pub filename: Option<String>,
    /// Its page, from one.
    pub page: Option<u32>,
    /// A point of it, as fractions of its width and height.
    pub point: Option<(f64, f64)>,
}

/// A comment to write down.
#[derive(Debug, Clone)]
pub struct NewComment {
    /// Who says it.
    pub reviewer: Reviewer,
    /// The comment it answers.
    pub parent: Option<String>,
    /// What it is about.
    pub anchor: Anchor,
    /// What they say.
    pub body: String,
}

/// Where a share stands, for a list of them.
#[derive(Debug, Clone, Default)]
pub struct Standing {
    /// Comments nobody has dealt with yet, answers not counted.
    pub open_comments: u32,
    /// Everybody's verdict.
    pub verdicts: Vec<Verdict>,
}

/// Comments and verdicts, as the rest of the server sees them.
#[derive(Debug, Clone)]
pub struct ReviewRepository {
    connection: DatabaseConnection,
}

impl ReviewRepository {
    /// Wraps a connection.
    #[must_use]
    pub const fn new(connection: DatabaseConnection) -> Self {
        Self { connection }
    }

    /// Everything said about a share, first come first.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the query fails.
    pub async fn comments(&self, share: ShareId) -> Result<Vec<Comment>, DbErr> {
        CommentEntity::find()
            .filter(share_comment::Column::ShareId.eq(share.to_string()))
            .order_by_asc(share_comment::Column::CreatedAt)
            .order_by_asc(share_comment::Column::Id)
            .all(&self.connection)
            .await
    }

    /// Everybody's verdict on a share, first come first.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the query fails.
    pub async fn verdicts(&self, share: ShareId) -> Result<Vec<Verdict>, DbErr> {
        VerdictEntity::find()
            .filter(share_verdict::Column::ShareId.eq(share.to_string()))
            .order_by_asc(share_verdict::Column::DecidedAt)
            .order_by_asc(share_verdict::Column::Id)
            .all(&self.connection)
            .await
    }

    /// Where each of these shares stands, in two queries for all of them. One
    /// nobody has reviewed is not in the answer.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if a query fails.
    pub async fn standings(&self, shares: &[ShareId]) -> Result<HashMap<ShareId, Standing>, DbErr> {
        let mut standings: HashMap<ShareId, Standing> = HashMap::new();
        if shares.is_empty() {
            return Ok(standings);
        }
        let by_id: HashMap<String, ShareId> =
            shares.iter().map(|id| (id.to_string(), *id)).collect();
        let open: Vec<(String, i64)> = {
            use sea_orm::QuerySelect as _;
            CommentEntity::find()
                .select_only()
                .column(share_comment::Column::ShareId)
                .column_as(share_comment::Column::Id.count(), "open")
                .filter(share_comment::Column::ShareId.is_in(by_id.keys().cloned()))
                .filter(share_comment::Column::ParentId.is_null())
                .filter(share_comment::Column::ResolvedAt.is_null())
                .group_by(share_comment::Column::ShareId)
                .into_tuple()
                .all(&self.connection)
                .await?
        };
        for (share, count) in open {
            if let Some(id) = by_id.get(&share) {
                standings.entry(*id).or_default().open_comments =
                    u32::try_from(count).unwrap_or(u32::MAX);
            }
        }
        let verdicts = VerdictEntity::find()
            .filter(share_verdict::Column::ShareId.is_in(by_id.keys().cloned()))
            .all(&self.connection)
            .await?;
        for verdict in verdicts {
            if let Some(id) = by_id.get(&verdict.share_id) {
                standings.entry(*id).or_default().verdicts.push(verdict);
            }
        }
        Ok(standings)
    }

    /// How many comments and verdicts a share has.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if a query fails.
    pub async fn count(&self, share: ShareId) -> Result<u64, DbErr> {
        let comments = CommentEntity::find()
            .filter(share_comment::Column::ShareId.eq(share.to_string()))
            .count(&self.connection)
            .await?;
        let verdicts = VerdictEntity::find()
            .filter(share_verdict::Column::ShareId.eq(share.to_string()))
            .count(&self.connection)
            .await?;
        Ok(comments.saturating_add(verdicts))
    }

    /// One comment of a share.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the query fails.
    pub async fn comment(&self, share: ShareId, id: &str) -> Result<Option<Comment>, DbErr> {
        CommentEntity::find_by_id(id)
            .filter(share_comment::Column::ShareId.eq(share.to_string()))
            .one(&self.connection)
            .await
    }

    /// Writes a comment down, and returns its identifier.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the insert fails.
    pub async fn add(
        &self,
        share: ShareId,
        new: NewComment,
        now: OffsetDateTime,
    ) -> Result<String, DbErr> {
        let id = ulid::Ulid::generate().to_string();
        let (user_id, author_key) = new.reviewer.identity.columns();
        CommentEntity::insert(share_comment::ActiveModel {
            id: Set(id.clone()),
            share_id: Set(share.to_string()),
            parent_id: Set(new.parent),
            file_id: Set(new.anchor.file_id),
            filename: Set(new.anchor.filename),
            page: Set(new.anchor.page.and_then(|page| i32::try_from(page).ok())),
            x: Set(new.anchor.point.map(|(x, _)| x)),
            y: Set(new.anchor.point.map(|(_, y)| y)),
            author: Set(new.reviewer.name),
            user_id: Set(user_id),
            author_key: Set(author_key),
            body: Set(new.body),
            resolved_at: Set(None),
            created_at: Set(now),
        })
        .exec(&self.connection)
        .await?;
        Ok(id)
    }

    /// Marks a comment as dealt with, or not any more.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the update fails.
    pub async fn resolve(&self, id: &str, at: Option<OffsetDateTime>) -> Result<(), DbErr> {
        CommentEntity::update_many()
            .col_expr(share_comment::Column::ResolvedAt, at.into())
            .filter(share_comment::Column::Id.eq(id))
            .exec(&self.connection)
            .await?;
        Ok(())
    }

    /// Removes a comment and its answers.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if the delete fails.
    pub async fn remove(&self, id: &str) -> Result<(), DbErr> {
        CommentEntity::delete_by_id(id)
            .exec(&self.connection)
            .await?;
        Ok(())
    }

    /// Records what somebody decided, in the place of what they had said
    /// before.
    ///
    /// # Errors
    ///
    /// Returns [`DbErr`] if a statement fails.
    pub async fn decide(
        &self,
        share: ShareId,
        reviewer: &Reviewer,
        approved: bool,
        now: OffsetDateTime,
    ) -> Result<(), DbErr> {
        if self.redecide(share, reviewer, approved, now).await? {
            return Ok(());
        }
        let (user_id, author_key) = reviewer.identity.columns();
        let inserted = VerdictEntity::insert(share_verdict::ActiveModel {
            id: Set(ulid::Ulid::generate().to_string()),
            share_id: Set(share.to_string()),
            author: Set(reviewer.name.clone()),
            user_id: Set(user_id),
            author_key: Set(author_key),
            approved: Set(approved),
            decided_at: Set(now),
        })
        .exec(&self.connection)
        .await;
        match inserted {
            Ok(_) => Ok(()),
            // Two clicks at once: the other one's row is there to change.
            Err(error) => {
                if self.redecide(share, reviewer, approved, now).await? {
                    Ok(())
                } else {
                    Err(error)
                }
            }
        }
    }

    async fn redecide(
        &self,
        share: ShareId,
        reviewer: &Reviewer,
        approved: bool,
        now: OffsetDateTime,
    ) -> Result<bool, DbErr> {
        let theirs = match &reviewer.identity {
            Identity::User(id) => share_verdict::Column::UserId.eq(id.to_string()),
            Identity::Key(digest) => share_verdict::Column::AuthorKey.eq(digest.clone()),
        };
        let changed = VerdictEntity::update_many()
            .col_expr(share_verdict::Column::Approved, approved.into())
            .col_expr(share_verdict::Column::Author, reviewer.name.clone().into())
            .col_expr(share_verdict::Column::DecidedAt, now.into())
            .filter(
                Condition::all()
                    .add(share_verdict::Column::ShareId.eq(share.to_string()))
                    .add(theirs),
            )
            .exec(&self.connection)
            .await?;
        Ok(changed.rows_affected > 0)
    }
}
