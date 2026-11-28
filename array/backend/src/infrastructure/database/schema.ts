import { TASK_PRIORITIES, WEEK_STARTS } from "../../shared/constants/domain.js";

const list = (values: readonly string[]) => values.map((value) => `'${value}'`).join(", ");

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

/**
 * conventions
 * - timestamps are iso 8601 utc strings.
 * - a task date is a plain calendar date "YYYY-MM-DD" with no time zone, so it never shifts a day.
 * - a task time is "HH:MM" in 24 hour form, or null for an all day task.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS user (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  week_start    TEXT NOT NULL DEFAULT 'monday' CHECK (week_start IN (${list(WEEK_STARTS)})),
  created_at    TEXT NOT NULL DEFAULT (${NOW})
);

-- one profile picture per user, kept as the image bytes. only png, jpeg and webp are stored.
CREATE TABLE IF NOT EXISTS user_avatar (
  user_id    INTEGER PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
  mime       TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp')),
  data       BLOB NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (${NOW})
);

-- server side cookie sessions. the cookie holds a random token, this table holds its hash.
CREATE TABLE IF NOT EXISTS session (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_session_user ON session(user_id);

CREATE TABLE IF NOT EXISTS task (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  task_date  TEXT NOT NULL CHECK (task_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  title      TEXT NOT NULL,
  notes      TEXT NOT NULL DEFAULT '',
  start_time TEXT CHECK (start_time IS NULL OR start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  priority   TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN (${list(TASK_PRIORITIES)})),
  done       INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  updated_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX IF NOT EXISTS idx_task_user_date ON task(user_id, task_date);
`;
