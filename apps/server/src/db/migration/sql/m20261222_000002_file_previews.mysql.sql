-- MySQL/MariaDB mirror of m20261222_000002_file_previews.sqlite.sql.
--
-- `MEDIUMBLOB`, not `BLOB`: the latter stops at 64 KiB, half of what one
-- picture may be.
CREATE TABLE IF NOT EXISTS file_previews (
    file_id      CHAR(26)    NOT NULL PRIMARY KEY,
    share_id     CHAR(26)    NOT NULL,
    content_type VARCHAR(64) NOT NULL,
    size_bytes   BIGINT      NOT NULL,
    content      MEDIUMBLOB  NOT NULL,
    created_at   DATETIME(6) NOT NULL,
    CONSTRAINT fk_file_previews_file FOREIGN KEY (file_id) REFERENCES file_shares (id) ON DELETE CASCADE,
    CONSTRAINT fk_file_previews_share FOREIGN KEY (share_id) REFERENCES shares (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX idx_file_previews_share ON file_previews (share_id);
