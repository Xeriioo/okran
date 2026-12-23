-- What the people a share was sent to think of it.
--
-- `reviews` lets whoever can open the share comment on it, and say whether it
-- is approved or needs a change.
ALTER TABLE shares ADD COLUMN reviews BOOLEAN NOT NULL DEFAULT FALSE;

-- # A comment
--
-- On the share as a whole, or on one of its files, and then maybe at a point of
-- it: `x` and `y` are fractions of the picture's or the page's width and height,
-- so they hold at any size, and `page` counts from one.
--
-- `file_id` is not a foreign key. The point of a comment is often that the file
-- gets replaced, and the comment has to survive that; `filename` is what it was
-- called then. A `file_id` the share no longer has is an earlier version.
--
-- `author` is a username, or what a visitor called themselves, which nobody
-- checked. `author_key` is the digest of a secret that visitor was given, to
-- take back what they wrote. Exactly one of it and `user_id` is set, until the
-- account is deleted.
CREATE TABLE IF NOT EXISTS share_comments (
    id          TEXT NOT NULL PRIMARY KEY,
    share_id    TEXT NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
    -- The comment it answers. One level: an answer has no answers.
    parent_id   TEXT REFERENCES share_comments (id) ON DELETE CASCADE,
    file_id     TEXT,
    filename    TEXT,
    page        INTEGER,
    x           REAL,
    y           REAL,
    author      TEXT NOT NULL,
    user_id     TEXT REFERENCES users (id) ON DELETE SET NULL,
    author_key  TEXT,
    body        TEXT NOT NULL,
    resolved_at TEXT,
    created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_share_comments_share ON share_comments (share_id, created_at);

-- # A verdict
--
-- One per person and share: changing one's mind changes the row. It is about
-- the files as they were at `decided_at`, and one given before the last file
-- came is shown as such.
CREATE TABLE IF NOT EXISTS share_verdicts (
    id         TEXT    NOT NULL PRIMARY KEY,
    share_id   TEXT    NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
    author     TEXT    NOT NULL,
    user_id    TEXT    REFERENCES users (id) ON DELETE SET NULL,
    author_key TEXT,
    approved   BOOLEAN NOT NULL,
    decided_at TEXT    NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_share_verdicts_user ON share_verdicts (share_id, user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_share_verdicts_key ON share_verdicts (share_id, author_key);
