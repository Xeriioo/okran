//! The `share_verdicts` table, as SeaORM sees it.

use sea_orm::entity::prelude::*;

/// A row of `share_verdicts`: whether somebody approved a share.
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "share_verdicts")]
pub struct Model {
    /// ULID in text form.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    /// The share it is about.
    pub share_id: String,
    /// Whose it is: a username, or a name nobody checked.
    pub author: String,
    /// The account it is from.
    pub user_id: Option<String>,
    /// Digest of the key of the visitor it is from.
    pub author_key: Option<String>,
    /// Whether they approved it, or asked for a change.
    pub approved: bool,
    /// When they last said so.
    pub decided_at: TimeDateTimeWithTimeZone,
}

/// No relations declared; the foreign keys are enforced by the database.
#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
