//! The `file_previews` table, as SeaORM sees it.

use sea_orm::entity::prelude::*;

/// A row of `file_previews`: the thumbnail of one file.
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "file_previews")]
pub struct Model {
    /// The file it is a picture of. One each, at most.
    #[sea_orm(primary_key, auto_increment = false)]
    pub file_id: String,
    /// The share that file is in, which is what is counted and cleared by.
    pub share_id: String,
    /// What the bytes are, read from the bytes.
    pub content_type: String,
    /// How many there are.
    pub size_bytes: i64,
    /// The picture.
    #[sea_orm(column_type = "Blob")]
    pub content: Vec<u8>,
    /// When it was given.
    pub created_at: TimeDateTimeWithTimeZone,
}

/// No relations declared: the foreign keys are enforced by the database, and
/// nothing here needs SeaORM to join across them.
#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
