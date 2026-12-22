//! Thumbnails: a small picture of a file, made by whoever sent it.
//!
//! The server stores what it is given and never looks inside beyond the first
//! bytes. They live in the database and not in a blob store; see the migration.

use sea_orm::{
    ActiveValue::Set,
    ColumnTrait as _, DatabaseConnection, EntityTrait as _, QueryFilter as _, QuerySelect as _,
    TransactionTrait as _,
    sea_query::{Expr, OnConflict},
};
use tessera_core::ShareId;
use time::OffsetDateTime;

use crate::db::{
    entity::{
        file_preview::{self, Entity as FilePreviewEntity},
        file_share::{self, Entity as FileShareEntity},
    },
    repository::total,
};

/// How many bytes of thumbnails one share may hold.
///
/// Room for several hundred of the size a browser makes for a gallery. Without
/// a ceiling a share's files could be one byte each and their thumbnails the
/// real content, in the table least suited to hold it.
pub const MAX_PER_SHARE: u64 = 16 * 1024 * 1024;

/// A stored thumbnail.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Preview {
    /// What the bytes are.
    pub content_type: String,
    /// The picture.
    pub content: Vec<u8>,
}

/// Which file a thumbnail is of.
#[derive(Debug, Clone, Copy)]
pub struct Subject<'a> {
    /// The share holding the file.
    pub share_id: ShareId,
    /// The file.
    pub file_id: &'a str,
}

/// How storing one ended.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Stored {
    /// It is kept, in place of any before it.
    Kept,
    /// The share holds as many bytes of them as one may.
    Full,
    /// The file is gone, or its content is.
    NoFile,
}

/// Thumbnails, as the rest of the server sees them.
#[derive(Debug, Clone)]
pub struct PreviewRepository {
    connection: DatabaseConnection,
}

impl PreviewRepository {
    /// Wraps a connection.
    #[must_use]
    pub const fn new(connection: DatabaseConnection) -> Self {
        Self { connection }
    }

    /// Keeps a thumbnail, replacing the one the file had.
    ///
    /// # Why it starts by writing to the file's row
    ///
    /// The sweep marks a share's files as gone and then deletes its thumbnails.
    /// One stored between those two would outlive the content it shows, for as
    /// long as the row is kept. Touching the row first takes its lock, so this
    /// either finishes before the sweep's mark, and is deleted by what follows
    /// it, or waits for it and finds nothing left to picture.
    ///
    /// # Errors
    ///
    /// Returns [`sea_orm::DbErr`] if a statement fails.
    pub async fn put(
        &self,
        subject: Subject<'_>,
        content_type: &str,
        content: Vec<u8>,
        now: OffsetDateTime,
    ) -> Result<Stored, sea_orm::DbErr> {
        let size = i64::try_from(content.len()).unwrap_or(i64::MAX);
        let transaction = self.connection.begin().await?;

        let there = FileShareEntity::update_many()
            .col_expr(
                file_share::Column::Storage,
                Expr::col(file_share::Column::Storage),
            )
            .filter(file_share::Column::Id.eq(subject.file_id))
            .filter(file_share::Column::ShareId.eq(subject.share_id.to_string()))
            .filter(file_share::Column::Storage.ne("gone"))
            .exec(&transaction)
            .await?;
        if there.rows_affected == 0 {
            transaction.rollback().await?;
            return Ok(Stored::NoFile);
        }

        // Two files of one share can be counted at the same moment and land
        // together a little past the line. The line is there to bound a share,
        // not to bill it, and quotas count the real figure.
        let others: Option<i64> = FilePreviewEntity::find()
            .filter(file_preview::Column::ShareId.eq(subject.share_id.to_string()))
            .filter(file_preview::Column::FileId.ne(subject.file_id))
            .select_only()
            .column_as(
                total::bytes(
                    self.connection.get_database_backend(),
                    Expr::col(file_preview::Column::SizeBytes),
                ),
                "total",
            )
            .into_tuple()
            .one(&transaction)
            .await?
            .flatten();
        let after = u64::try_from(others.unwrap_or(0).saturating_add(size)).unwrap_or(u64::MAX);
        if after > MAX_PER_SHARE {
            transaction.rollback().await?;
            return Ok(Stored::Full);
        }

        FilePreviewEntity::insert(file_preview::ActiveModel {
            file_id: Set(subject.file_id.to_owned()),
            share_id: Set(subject.share_id.to_string()),
            content_type: Set(content_type.to_owned()),
            size_bytes: Set(size),
            content: Set(content),
            created_at: Set(now),
        })
        .on_conflict(
            OnConflict::column(file_preview::Column::FileId)
                .update_columns([
                    file_preview::Column::ContentType,
                    file_preview::Column::SizeBytes,
                    file_preview::Column::Content,
                    file_preview::Column::CreatedAt,
                ])
                .to_owned(),
        )
        .exec_without_returning(&transaction)
        .await?;
        transaction.commit().await?;
        Ok(Stored::Kept)
    }

    /// The thumbnail of one file, if it has one.
    ///
    /// # Errors
    ///
    /// Returns [`sea_orm::DbErr`] if the query fails.
    pub async fn find(&self, file_id: &str) -> Result<Option<Preview>, sea_orm::DbErr> {
        Ok(FilePreviewEntity::find_by_id(file_id.to_owned())
            .one(&self.connection)
            .await?
            .map(|row| Preview {
                content_type: row.content_type,
                content: row.content,
            }))
    }
}
