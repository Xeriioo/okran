-- MySQL/MariaDB mirror of m20261222_000003_requests.sqlite.sql.
--
-- The keys are constraints of their own: `InnoDB` ignores a `REFERENCES`
-- written on a column.
CREATE TABLE IF NOT EXISTS requests (
    id             CHAR(26)     NOT NULL PRIMARY KEY,
    code           VARCHAR(64)  NOT NULL UNIQUE,
    user_id        CHAR(26)     NOT NULL,
    title          VARCHAR(191) NOT NULL,
    message        VARCHAR(500),
    password_hash  VARCHAR(191),
    max_deposits   INT,
    deposit_count  INT          NOT NULL DEFAULT 0,
    max_file_bytes BIGINT,
    closed_at      DATETIME(6),
    expires_at     DATETIME(6)  NOT NULL,
    created_at     DATETIME(6)  NOT NULL,
    updated_at     DATETIME(6)  NOT NULL,
    CONSTRAINT fk_requests_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX idx_requests_user ON requests (user_id, created_at);
CREATE INDEX idx_requests_expires ON requests (expires_at);

ALTER TABLE shares ADD COLUMN request_id CHAR(26);
ALTER TABLE shares ADD COLUMN sender_name VARCHAR(191);
ALTER TABLE shares ADD COLUMN private BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE shares ADD CONSTRAINT fk_shares_request FOREIGN KEY (request_id) REFERENCES requests (id) ON DELETE SET NULL;

CREATE INDEX idx_shares_request ON shares (request_id);

ALTER TABLE uploads ADD COLUMN request_id CHAR(26);
ALTER TABLE uploads ADD COLUMN sender_name VARCHAR(191);
ALTER TABLE uploads ADD COLUMN private BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE uploads ADD CONSTRAINT fk_uploads_request FOREIGN KEY (request_id) REFERENCES requests (id) ON DELETE SET NULL;
