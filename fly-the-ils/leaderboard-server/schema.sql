-- Fly the ILS leaderboard: the database. Safe to run again.
CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY,
  who TEXT NOT NULL,            -- three letters
  points INTEGER NOT NULL,
  day TEXT NOT NULL,            -- US Central date, such as 2026-12-31
  flight TEXT NOT NULL UNIQUE   -- random flight number, so a flight counts once
);
CREATE INDEX IF NOT EXISTS best ON scores (points DESC, id);

-- Initials the board refuses. The list is kept in the database only.
CREATE TABLE IF NOT EXISTS blocked (who TEXT PRIMARY KEY) WITHOUT ROWID;
