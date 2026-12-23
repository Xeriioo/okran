//! The `share_comments` table, as SeaORM sees it.

use sea_orm::entity::prelude::*;

/// A row of `share_comments`: something somebody said about a share.
#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "share_comments")]
pub struct Model {
    /// ULID in text form.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    /// The share it is about.
    pub share_id: String,
    /// The comment it answers.
    pub parent_id: Option<String>,
    /// The file it is about. The share may no longer have it.
    pub file_id: Option<String>,
    /// What that file was called.
    pub filename: Option<String>,
    /// The page it points at, from one.
    pub page: Option<i32>,
    /// How far across it points, from 0 to 1.
    pub x: Option<f64>,
    /// How far down it points, from 0 to 1.
    pub y: Option<f64>,
    /// Who said it: a username, or a name nobody checked.
    pub author: String,
    /// The account that said it.
    pub user_id: Option<String>,
    /// Digest of the key of the visitor who said it.
    pub author_key: Option<String>,
    /// What they said.
    pub body: String,
    /// When it was dealt with.
    pub resolved_at: Option<TimeDateTimeWithTimeZone>,
    /// When it was said.
    pub created_at: TimeDateTimeWithTimeZone,
}

/// No relations declared; the foreign keys are enforced by the database.
#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
