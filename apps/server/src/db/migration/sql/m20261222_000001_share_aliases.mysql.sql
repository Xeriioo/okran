-- MySQL/MariaDB mirror of m20261222_000001_share_aliases.sqlite.sql.
ALTER TABLE shares ADD COLUMN message VARCHAR(500);
ALTER TABLE shares ADD COLUMN alias VARCHAR(64);

CREATE UNIQUE INDEX idx_shares_alias ON shares (alias);
