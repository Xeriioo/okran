//! Comments on a share, and who approved it.
//!
//! The SQL lives in `sql/`, and the SQLite file carries the reasoning.

use sea_orm_migration::prelude::*;

pub(super) const SQLITE: &str = include_str!("sql/m20261223_000003_reviews.sqlite.sql");
pub(super) const POSTGRES: &str = include_str!("sql/m20261223_000003_reviews.postgres.sql");
pub(super) const MYSQL: &str = include_str!("sql/m20261223_000003_reviews.mysql.sql");

const DOWN: &str = "DROP TABLE IF EXISTS share_verdicts;\n\
                    DROP TABLE IF EXISTS share_comments;\n\
                    ALTER TABLE shares DROP COLUMN reviews;\n";

#[derive(Debug, DeriveMigrationName)]
pub(super) struct Migration;

#[async_trait::async_trait]
// `MigrationTrait` elides the lifetime in its own signature. Writing
// `SchemaManager<'_>` here would make it early-bound and the impl would no
// longer match the trait, so the elision is required, not a style choice.
#[expect(
    elided_lifetimes_in_paths,
    reason = "must match MigrationTrait's declared signature exactly"
)]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        super::execute_for_backend(manager, SQLITE, POSTGRES, MYSQL).await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        super::execute_portable(manager, DOWN).await
    }
}
