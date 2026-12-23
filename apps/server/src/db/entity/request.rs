//! The `requests` table, as SeaORM sees it.

use sea_orm::entity::prelude::*;

/// A row of `requests`: a link people send files through.
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "requests")]
pub struct Model {
    /// ULID in text form.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    /// The public code, as it appears in `/r/{code}`.
    #[sea_orm(unique)]
    pub code: String,
    /// Who asked, and who owns what arrives.
    pub user_id: String,
    /// What is being asked for.
    pub title: String,
    /// A few words shown with it.
    pub message: Option<String>,
    /// Argon2 hash of its password, or `None` if it has none.
    pub password_hash: Option<String>,
    /// How many deposits it accepts, or `None` for no limit.
    pub max_deposits: Option<i32>,
    /// How many places have been claimed. See the migration.
    pub deposit_count: i32,
    /// The largest file it accepts, or `None` when only the owner's ceilings
    /// apply.
    pub max_file_bytes: Option<i64>,
    /// What it expects, as a JSON list of names, or `None`.
    pub items: Option<String>,
    /// The file extensions it takes, as a JSON list, or `None` for any.
    pub accepts: Option<String>,
    /// When its owner closed it.
    pub closed_at: Option<TimeDateTimeWithTimeZone>,
    /// When it stops accepting anything.
    pub expires_at: TimeDateTimeWithTimeZone,
    /// When it was made.
    pub created_at: TimeDateTimeWithTimeZone,
    /// When it last changed.
    pub updated_at: TimeDateTimeWithTimeZone,
}

/// No relations declared; the foreign keys are enforced by the database.
#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
