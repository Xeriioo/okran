-- A small picture of a file, made by the sender's browser.
--
-- The server never decodes an image, so it can only keep the one it is given.
--
-- # Why in the database
--
-- A thumbnail is a few kilobytes and is read by the dozen, one request each. In
-- the store every one would be a billed request and a second object to delete,
-- sweep and reconcile. Here it goes with the row it belongs to.
--
-- # Why both keys
--
-- `file_id` is what it is a picture of, and the cascade that removes it with the
-- share. `share_id` is what is counted and what the sweep clears by: a dead
-- share keeps its `file_shares` rows for a while and must not keep pictures of
-- what they held.
--
-- `size_bytes` repeats the length of `content` so that quotas and the ceiling on
-- one share sum a number instead of reading the pictures.
CREATE TABLE IF NOT EXISTS file_previews (
    file_id      TEXT NOT NULL PRIMARY KEY REFERENCES file_shares (id) ON DELETE CASCADE,
    share_id     TEXT NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
    -- Read from the bytes, never from what the client called them.
    content_type TEXT NOT NULL,
    size_bytes   INTEGER NOT NULL,
    content      BLOB NOT NULL,
    created_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_file_previews_share ON file_previews (share_id);
