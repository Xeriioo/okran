//! Who a link was mailed to, and what a request asks for piece by piece.
//!
//! The SQL lives in `sql/`, and the SQLite file carries the reasoning.

use sea_orm_migration::prelude::*;

pub(super) const SQLITE: &str = include_str!("sql/m20261223_000001_recipients.sqlite.sql");
pub(super) const POSTGRES: &str = include_str!("sql/m20261223_000001_recipients.postgres.sql");
pub(super) const MYSQL: &str = include_str!("sql/m20261223_000001_recipients.mysql.sql");

const DOWN: &str = "ALTER TABLE uploads DROP COLUMN item;\n\
                    ALTER TABLE file_shares DROP COLUMN item;\n\
                    ALTER TABLE requests DROP COLUMN accepts;\n\
                    ALTER TABLE requests DROP COLUMN items;\n\
                    DROP TABLE IF EXISTS recipients;\n";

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

    /// An address is written down for one link and must not outlive it.
    #[test]
    fn a_recipient_goes_with_what_they_were_sent() {
        for (dialect, sql) in [("sqlite", SQLITE), ("postgres", POSTGRES), ("mysql", MYSQL)] {
            assert_eq!(sql.matches("ON DELETE CASCADE").count(), 2, "{dialect}");
        }
    }
}
