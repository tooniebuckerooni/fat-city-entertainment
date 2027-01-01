-- "Answer from the bar": a host opens a room, guests answer tonight's five.
-- No manual step: the Worker runs these same statements itself (ensureSchema
-- in src/index.js), because a Workers Builds deploy does not run migrations.
--
-- rooms.prompts   JSON list of {id,q}, fixed when the room opens.
-- rooms.host_key  random; only the host's screen has it.
-- room_answers    the room's own board. Kept apart from `answers`, which stays
--                 the public tally behind the 100-answer rule.
CREATE TABLE IF NOT EXISTS rooms (
  code       TEXT PRIMARY KEY,
  host_key   TEXT NOT NULL,
  venue      TEXT,
  prompts    TEXT NOT NULL,
  net        TEXT,
  open       INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS room_answers (
  code       TEXT NOT NULL,
  prompt_id  TEXT NOT NULL,
  voter      TEXT NOT NULL,
  akey       TEXT NOT NULL,
  text       TEXT NOT NULL,
  hidden     INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (code, prompt_id, voter)
);
