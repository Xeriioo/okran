-- PostgreSQL mirror of m20261222_000003_requests.sqlite.sql.
CREATE TABLE IF NOT EXISTS requests (
    id             TEXT        NOT NULL PRIMARY KEY,
    code           TEXT        NOT NULL UNIQUE,
    user_id        TEXT        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title          TEXT        NOT NULL,
    message        TEXT,
    password_hash  TEXT,
    max_deposits   INTEGER,
    deposit_count  INTEGER     NOT NULL DEFAULT 0,
    max_file_bytes BIGINT,
    closed_at      TIMESTAMPTZ,
    expires_at     TIMESTAMPTZ NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL,
    updated_at     TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_requests_user ON requests (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_requests_expires ON requests (expires_at);

ALTER TABLE shares ADD COLUMN request_id TEXT REFERENCES requests (id) ON DELETE SET NULL;
ALTER TABLE shares ADD COLUMN sender_name TEXT;
ALTER TABLE shares ADD COLUMN private BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_shares_request ON shares (request_id);

ALTER TABLE uploads ADD COLUMN request_id TEXT REFERENCES requests (id) ON DELETE SET NULL;
ALTER TABLE uploads ADD COLUMN sender_name TEXT;
ALTER TABLE uploads ADD COLUMN private BOOLEAN NOT NULL DEFAULT FALSE;
