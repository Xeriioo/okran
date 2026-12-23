-- PostgreSQL mirror of m20261223_000003_reviews.sqlite.sql.
ALTER TABLE shares ADD COLUMN reviews BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS share_comments (
    id          TEXT        NOT NULL PRIMARY KEY,
    share_id    TEXT        NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
    parent_id   TEXT        REFERENCES share_comments (id) ON DELETE CASCADE,
    file_id     TEXT,
    filename    TEXT,
    page        INTEGER,
    x           DOUBLE PRECISION,
    y           DOUBLE PRECISION,
    author      TEXT        NOT NULL,
    user_id     TEXT        REFERENCES users (id) ON DELETE SET NULL,
    author_key  TEXT,
    body        TEXT        NOT NULL,
    resolved_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_share_comments_share ON share_comments (share_id, created_at);

CREATE TABLE IF NOT EXISTS share_verdicts (
    id         TEXT        NOT NULL PRIMARY KEY,
    share_id   TEXT        NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
    author     TEXT        NOT NULL,
    user_id    TEXT        REFERENCES users (id) ON DELETE SET NULL,
    author_key TEXT,
    approved   BOOLEAN     NOT NULL,
    decided_at TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_share_verdicts_user ON share_verdicts (share_id, user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_share_verdicts_key ON share_verdicts (share_id, author_key);
