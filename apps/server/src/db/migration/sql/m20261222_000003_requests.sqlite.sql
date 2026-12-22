-- Links that let somebody without an account send files to somebody who has one.
--
-- # The request
--
-- One row per link. `code` is made like a share's and is looked up the same way,
-- in its own table, so `/r/` and `/s/` cannot open each other's.
--
-- `expires_at` is NOT NULL, unlike a share's: a forgotten link here is an open
-- door into somebody's storage, not a file nobody fetches.
--
-- `deposit_count` counts places claimed, not shares that exist. It is raised in
-- the same statement that compares it with `max_deposits`, so two senders
-- racing for the last place get one winner. A claim is made before the bytes
-- arrive; see `repository::request` for when it is given back.
--
-- Owned with CASCADE, not SET NULL: a request without an owner has nobody to
-- deliver to.
CREATE TABLE IF NOT EXISTS requests (
    id             TEXT NOT NULL PRIMARY KEY,
    code           TEXT NOT NULL UNIQUE,
    user_id        TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title          TEXT NOT NULL,
    message        TEXT,
    password_hash  TEXT,
    -- NULL for as many as people send before it expires.
    max_deposits   INTEGER,
    deposit_count  INTEGER NOT NULL DEFAULT 0,
    -- NULL when only the owner's own ceilings apply.
    max_file_bytes INTEGER,
    closed_at      TEXT,
    expires_at     TEXT NOT NULL,
    created_at     TEXT NOT NULL,
    updated_at     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_requests_user ON requests (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_requests_expires ON requests (expires_at);

-- # What arrived through one
--
-- A deposit is an ordinary share of the request's owner. `request_id` says which
-- link it came through and is cleared when that link is deleted, because what
-- was received stays.
--
-- `private` is why the first is not enough. It is what keeps a deposit from
-- being read by anybody but its owner, and it has to survive the request being
-- deleted: reading privacy off `request_id` would publish every file received
-- through a link the moment its owner tidied the link away. Only publishing
-- clears it.
ALTER TABLE shares ADD COLUMN request_id TEXT REFERENCES requests (id) ON DELETE SET NULL;
ALTER TABLE shares ADD COLUMN sender_name TEXT;
ALTER TABLE shares ADD COLUMN private INTEGER NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_shares_request ON shares (request_id);

-- The same three for a deposit whose first file is still arriving. `private` is
-- carried separately here for the same reason: a request deleted while a file
-- is on its way must not turn that file into a public share.
ALTER TABLE uploads ADD COLUMN request_id TEXT REFERENCES requests (id) ON DELETE SET NULL;
ALTER TABLE uploads ADD COLUMN sender_name TEXT;
ALTER TABLE uploads ADD COLUMN private INTEGER NOT NULL DEFAULT FALSE;
