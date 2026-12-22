-- What an owner says about a share, and a name they can say out loud.
--
-- # `message`
--
-- A few words shown with the title. Plain text; an encrypted share keeps its
-- description in `sealed_details` instead and leaves this NULL.
--
-- # `alias`
--
-- A readable second name for the link, `/s/holidays` beside `/s/7Q4M9KDP`. The
-- code stays: it is the share's real name, and what the owner's routes use.
--
-- A word is guessable where a code is not, so the server only ever sets one on
-- a share that has a password. That rule is in the `UPDATE` that sets it, since
-- it spans two columns two requests can change at once.
--
-- Unique, so two owners asking for one word at the same moment get one winner
-- decided by the index. NULL is not equal to NULL in any of the three
-- dialects, so the shares without an alias do not collide.
ALTER TABLE shares ADD COLUMN message TEXT;
ALTER TABLE shares ADD COLUMN alias TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_shares_alias ON shares (alias);
