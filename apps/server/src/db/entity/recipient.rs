//! The `recipients` table, as SeaORM sees it.

use sea_orm::entity::prelude::*;

/// A row of `recipients`: somebody a link was mailed to.
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "recipients")]
pub struct Model {
    /// ULID in text form.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    /// The share they were sent, or `None` for a request link.
    pub share_id: Option<String>,
    /// The request link they were sent, or `None` for a share.
    pub request_id: Option<String>,
    /// Their address.
    pub email: String,
    /// What their link carries. See the migration.
    #[sea_orm(unique)]
    pub token: String,
    /// When the relay last took a mail to them, or `None` if it never did.
    pub sent_at: Option<TimeDateTimeWithTimeZone>,
    /// When their link was first opened.
    pub opened_at: Option<TimeDateTimeWithTimeZone>,
    /// When they first downloaded the share, or answered the request.
    pub done_at: Option<TimeDateTimeWithTimeZone>,
    /// When they were reminded that it ends soon.
    pub reminded_at: Option<TimeDateTimeWithTimeZone>,
    /// When they were added.
    pub created_at: TimeDateTimeWithTimeZone,
}

/// No relations declared; the foreign keys are enforced by the database.
#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
