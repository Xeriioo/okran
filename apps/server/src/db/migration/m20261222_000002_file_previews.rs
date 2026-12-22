//! Thumbnails, one per file at most, made by whoever sent it.
//!
//! The SQL lives in `sql/`, and the SQLite file carries the reasoning.

use sea_orm_migration::prelude::*;

pub(super) const SQLITE: &str = include_str!("sql/m20261222_000002_file_previews.sqlite.sql");
pub(super) const POSTGRES: &str = include_str!("sql/m20261222_000002_file_previews.postgres.sql");
pub(super) const MYSQL: &str = include_str!("sql/m20261222_000002_file_previews.mysql.sql");

/// The indexes go with the table on every backend.
const DOWN: &str = "DROP TABLE IF EXISTS file_previews;\n";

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

#[cfg(test)]
mod tests {
    use super::{MYSQL, POSTGRES, SQLITE};

    /// A picture of a file must not outlive the file.
    #[test]
    fn a_preview_goes_with_its_file_and_its_share() {
        for (dialect, sql) in [("sqlite", SQLITE), ("postgres", POSTGRES), ("mysql", MYSQL)] {
            assert_eq!(sql.matches("ON DELETE CASCADE").count(), 2, "{dialect}");
        }
    }
}
