-- MySQL/MariaDB mirror of m20261223_000003_reviews.sqlite.sql.
--
-- The keys are constraints of their own: `InnoDB` ignores a `REFERENCES`
-- written on a column.
ALTER TABLE shares ADD COLUMN reviews BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS share_comments (
    id          CHAR(26)     NOT NULL PRIMARY KEY,
    share_id    CHAR(26)     NOT NULL,
    parent_id   CHAR(26),
    file_id     CHAR(26),
    filename    TEXT,
    page        INTEGER,
    x           DOUBLE,
    y           DOUBLE,
    author      VARCHAR(191) NOT NULL,
    user_id     CHAR(26),
    author_key  VARCHAR(191),
    body        TEXT         NOT NULL,
    resolved_at DATETIME(6),
    created_at  DATETIME(6)  NOT NULL,
    CONSTRAINT fk_share_comments_share FOREIGN KEY (share_id) REFERENCES shares (id) ON DELETE CASCADE,
    CONSTRAINT fk_share_comments_parent FOREIGN KEY (parent_id) REFERENCES share_comments (id) ON DELETE CASCADE,
    CONSTRAINT fk_share_comments_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX idx_share_comments_share ON share_comments (share_id, created_at);

CREATE TABLE IF NOT EXISTS share_verdicts (
    id         CHAR(26)     NOT NULL PRIMARY KEY,
    share_id   CHAR(26)     NOT NULL,
    author     VARCHAR(191) NOT NULL,
    user_id    CHAR(26),
    author_key VARCHAR(191),
    approved   BOOLEAN      NOT NULL,
    decided_at DATETIME(6)  NOT NULL,
    CONSTRAINT fk_share_verdicts_share FOREIGN KEY (share_id) REFERENCES shares (id) ON DELETE CASCADE,
    CONSTRAINT fk_share_verdicts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE UNIQUE INDEX idx_share_verdicts_user ON share_verdicts (share_id, user_id);
CREATE UNIQUE INDEX idx_share_verdicts_key ON share_verdicts (share_id, author_key);
