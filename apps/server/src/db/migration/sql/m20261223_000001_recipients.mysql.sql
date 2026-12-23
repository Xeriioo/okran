-- MySQL/MariaDB mirror of m20261223_000001_recipients.sqlite.sql.
--
-- The keys are constraints of their own: `InnoDB` ignores a `REFERENCES`
-- written on a column.
CREATE TABLE IF NOT EXISTS recipients (
    id          CHAR(26)     NOT NULL PRIMARY KEY,
    share_id    CHAR(26),
    request_id  CHAR(26),
    email       VARCHAR(254) NOT NULL,
    token       VARCHAR(191) NOT NULL UNIQUE,
    sent_at     DATETIME(6),
    opened_at   DATETIME(6),
    done_at     DATETIME(6),
    reminded_at DATETIME(6),
    created_at  DATETIME(6)  NOT NULL,
    CONSTRAINT fk_recipients_share FOREIGN KEY (share_id) REFERENCES shares (id) ON DELETE CASCADE,
    CONSTRAINT fk_recipients_request FOREIGN KEY (request_id) REFERENCES requests (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE UNIQUE INDEX idx_recipients_share ON recipients (share_id, email);
CREATE UNIQUE INDEX idx_recipients_request ON recipients (request_id, email);

ALTER TABLE requests ADD COLUMN items TEXT;
ALTER TABLE requests ADD COLUMN accepts TEXT;

ALTER TABLE file_shares ADD COLUMN item VARCHAR(191);
ALTER TABLE uploads ADD COLUMN item VARCHAR(191);
