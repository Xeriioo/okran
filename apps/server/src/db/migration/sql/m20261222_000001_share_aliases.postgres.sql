-- PostgreSQL mirror of m20261222_000001_share_aliases.sqlite.sql.
ALTER TABLE shares ADD COLUMN message TEXT;
ALTER TABLE shares ADD COLUMN alias TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_shares_alias ON shares (alias);
