//! A message on a share, and a readable name for its link.
//!
//! The SQL lives in `sql/`, and the SQLite file carries the reasoning.

use sea_orm_migration::prelude::*;

pub(super) const SQLITE: &str = include_str!("sql/m20261222_000001_share_aliases.sqlite.sql");
pub(super) const POSTGRES: &str = include_str!("sql/m20261222_000001_share_aliases.postgres.sql");
pub(super) const MYSQL: &str = include_str!("sql/m20261222_000001_share_aliases.mysql.sql");

/// The index first: SQLite will not drop a column one still covers.
const DOWN: &str = "DROP INDEX IF EXISTS idx_shares_alias;\n\
                    ALTER TABLE shares DROP COLUMN alias;\n\
                    ALTER TABLE shares DROP COLUMN message;\n";

/// MySQL has no `DROP INDEX IF EXISTS`, and drops the index with its column.
const DOWN_MYSQL: &str = "ALTER TABLE shares DROP COLUMN alias;\n\
                          ALTER TABLE shares DROP COLUMN message;\n";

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
        super::execute_for_backend(manager, DOWN, DOWN, DOWN_MYSQL).await
    }
}

#[cfg(test)]
mod tests {
    use super::{MYSQL, POSTGRES, SQLITE};

    /// Two owners asking for one word at once are told apart by the index and
    /// by nothing else.
    #[test]
    fn every_dialect_makes_an_alias_unique() {
        for (dialect, sql) in [("sqlite", SQLITE), ("postgres", POSTGRES), ("mysql", MYSQL)] {
            assert!(sql.contains("CREATE UNIQUE INDEX"), "{dialect}");
        }
    }
}
