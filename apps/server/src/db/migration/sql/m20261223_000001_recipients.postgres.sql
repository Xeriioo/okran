-- PostgreSQL mirror of m20261223_000001_recipients.sqlite.sql.
CREATE TABLE IF NOT EXISTS recipients (
    id          TEXT        NOT NULL PRIMARY KEY,
    share_id    TEXT        REFERENCES shares (id) ON DELETE CASCADE,
    request_id  TEXT        REFERENCES requests (id) ON DELETE CASCADE,
    email       TEXT        NOT NULL,
    token       TEXT        NOT NULL UNIQUE,
    sent_at     TIMESTAMPTZ,
    opened_at   TIMESTAMPTZ,
    done_at     TIMESTAMPTZ,
    reminded_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_recipients_share ON recipients (share_id, email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_recipients_request ON recipients (request_id, email);

ALTER TABLE requests ADD COLUMN items TEXT;
ALTER TABLE requests ADD COLUMN accepts TEXT;

ALTER TABLE file_shares ADD COLUMN item TEXT;
ALTER TABLE uploads ADD COLUMN item TEXT;
