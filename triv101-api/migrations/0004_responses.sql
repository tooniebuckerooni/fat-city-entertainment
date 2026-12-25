-- One answer per player per question.
-- Before this, POST /api/answer added a vote every time it was called, so one
-- person could fill a question to 100 and push it into the game. Each row is
-- one player's one say on one question, whether they typed it or upvoted it.
--
-- voter  random per-browser token (never a login, never an IP).
-- net    salted hash of the connection, used only to cap how much of a
--        question can come from one place. The raw IP is never stored.
--
-- No manual step: the Worker runs these same statements itself (ensureSchema
-- in src/index.js), because a Workers Builds deploy does not run migrations.
CREATE TABLE IF NOT EXISTS responses (
  prompt_id  TEXT NOT NULL,
  voter      TEXT NOT NULL,
  net        TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (prompt_id, voter)
);
CREATE INDEX IF NOT EXISTS idx_responses_net ON responses (prompt_id, net);
