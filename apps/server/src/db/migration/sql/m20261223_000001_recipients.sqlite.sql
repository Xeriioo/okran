-- People a share or a request link was mailed to, and what a request asks for
-- piece by piece.
--
-- # The recipient
--
-- One row per address and link, whichever of the two the link is: exactly one
-- of `share_id` and `request_id` is set. They go with it, so nobody's address
-- outlives the reason it was written down.
--
-- `token` is in the link that person was sent (`?to=`), and says only that they
-- opened it or were done with it. It is kept as it is and not as a digest,
-- because the reminder has to write the same link again and because it opens
-- nothing: whoever finds one can tick a box about somebody.
--
-- `sent_at` is empty when the relay refused the mail.
CREATE TABLE IF NOT EXISTS recipients (
    id          TEXT NOT NULL PRIMARY KEY,
    share_id    TEXT REFERENCES shares (id) ON DELETE CASCADE,
    request_id  TEXT REFERENCES requests (id) ON DELETE CASCADE,
    email       TEXT NOT NULL,
    token       TEXT NOT NULL UNIQUE,
    sent_at     TEXT,
    opened_at   TEXT,
    done_at     TEXT,
    reminded_at TEXT,
    created_at  TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_recipients_share ON recipients (share_id, email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_recipients_request ON recipients (request_id, email);

-- # What a request asks for
--
-- Both are JSON lists of text, or NULL for none: `items` names the documents
-- expected ("Passport", "Proof of address"), `accepts` the file extensions
-- taken. Read and written whole and never searched, so not tables.
ALTER TABLE requests ADD COLUMN items TEXT;
ALTER TABLE requests ADD COLUMN accepts TEXT;

-- Which of the items a received file is, by name. By name and not by position:
-- the owner may reorder the list, and a file received for an item since
-- removed still says what it was sent as.
ALTER TABLE file_shares ADD COLUMN item TEXT;

-- The same, for a file still arriving.
ALTER TABLE uploads ADD COLUMN item TEXT;
