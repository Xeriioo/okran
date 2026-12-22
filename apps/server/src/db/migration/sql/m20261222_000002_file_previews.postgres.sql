-- PostgreSQL mirror of m20261222_000002_file_previews.sqlite.sql.
CREATE TABLE IF NOT EXISTS file_previews (
    file_id      TEXT        NOT NULL PRIMARY KEY REFERENCES file_shares (id) ON DELETE CASCADE,
    share_id     TEXT        NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
    content_type TEXT        NOT NULL,
    size_bytes   BIGINT      NOT NULL,
    content      BYTEA       NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_file_previews_share ON file_previews (share_id);
