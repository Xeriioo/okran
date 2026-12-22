//! Request links, and what marks a share or a session as having come through
//! one.
//!
//! The SQL lives in `sql/`, and the SQLite file carries the reasoning.

use sea_orm_migration::prelude::*;

pub(super) const SQLITE: &str = include_str!("sql/m20261222_000003_requests.sqlite.sql");
pub(super) const POSTGRES: &str = include_str!("sql/m20261222_000003_requests.postgres.sql");
pub(super) const MYSQL: &str = include_str!("sql/m20261222_000003_requests.mysql.sql");

/// Loses who sent what and, with `private`, what kept deposits from being read
/// by anybody holding their code. Rolling back past this on an instance that
/// received some publishes them to whoever knows a code, so delete them first.
const DOWN: &str = "DROP INDEX IF EXISTS idx_shares_request;\n\
                    ALTER TABLE shares DROP COLUMN request_id;\n\
                    ALTER TABLE shares DROP COLUMN sender_name;\n\
                    ALTER TABLE shares DROP COLUMN private;\n\
                    ALTER TABLE uploads DROP COLUMN request_id;\n\
                    ALTER TABLE uploads DROP COLUMN sender_name;\n\
                    ALTER TABLE uploads DROP COLUMN private;\n\
                    DROP TABLE IF EXISTS requests;\n";

/// MySQL will not drop a column a foreign key still names, and drops the index
/// with the column.
const DOWN_MYSQL: &str = "ALTER TABLE shares DROP FOREIGN KEY fk_shares_request;\n\
                          ALTER TABLE shares DROP COLUMN request_id;\n\
                          ALTER TABLE shares DROP COLUMN sender_name;\n\
                          ALTER TABLE shares DROP COLUMN private;\n\
                          ALTER TABLE uploads DROP FOREIGN KEY fk_uploads_request;\n\
                          ALTER TABLE uploads DROP COLUMN request_id;\n\
                          ALTER TABLE uploads DROP COLUMN sender_name;\n\
                          ALTER TABLE uploads DROP COLUMN private;\n\
                          DROP TABLE IF EXISTS requests;\n";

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

    /// Deleting a request keeps what it received: the shares and the uploads
    /// still arriving lose the reference, not their rows.
    #[test]
    fn deleting_a_request_leaves_its_deposits() {
        for (dialect, sql) in [("sqlite", SQLITE), ("postgres", POSTGRES), ("mysql", MYSQL)] {
            assert_eq!(sql.matches("ON DELETE SET NULL").count(), 2, "{dialect}");
        }
    }

    /// Privacy has a column of its own, so clearing `request_id` cannot clear
    /// it too.
    #[test]
    fn a_deposit_is_marked_apart_from_its_request() {
        for (dialect, sql) in [("sqlite", SQLITE), ("postgres", POSTGRES), ("mysql", MYSQL)] {
            assert_eq!(sql.matches("ADD COLUMN private").count(), 2, "{dialect}");
        }
    }
}
