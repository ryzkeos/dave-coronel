import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config';

fs.mkdirSync(path.dirname(config.db_path), { recursive: true });
fs.mkdirSync(path.join(config.upload_dir, 'players'), { recursive: true });

const raw = new DatabaseSync(config.db_path);
raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

export type Row = Record<string, any>;

const name_pattern = /^[a-z_]+$/;

const bind = (params: unknown[]) =>
  params.map((value) => (value === undefined ? null : typeof value === 'boolean' ? (value ? 1 : 0) : value)) as any[];

const normalize = (row: any): Row => {
  const out: Row = { ...row };
  for (const key of Object.keys(out)) {
    if (key.startsWith('is_') && out[key] !== null) out[key] = Boolean(out[key]);
  }
  return out;
};

export const all = (sql: string, ...params: unknown[]): Row[] =>
  raw.prepare(sql).all(...bind(params)).map(normalize);

export const get = (sql: string, ...params: unknown[]): Row | undefined => {
  const row = raw.prepare(sql).get(...bind(params));
  return row ? normalize(row) : undefined;
};

export const run = (sql: string, ...params: unknown[]) => {
  const result = raw.prepare(sql).run(...bind(params));
  return { changes: Number(result.changes), id: Number(result.lastInsertRowid) };
};

export const tx = <T>(fn: () => T): T => {
  raw.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    raw.exec('COMMIT');
    return result;
  } catch (error) {
    raw.exec('ROLLBACK');
    throw error;
  }
};

export const now_iso = () => new Date().toISOString();

export const insert_row = (table: string, data: Row): number => {
  const keys = Object.keys(data);
  if (!name_pattern.test(table) || keys.some((key) => !name_pattern.test(key))) throw new Error('bad column name');
  const sql = `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
  return run(sql, ...keys.map((key) => data[key])).id;
};

export const update_row = (table: string, id: number, data: Row) => {
  const keys = Object.keys(data);
  if (!keys.length) return;
  if (!name_pattern.test(table) || keys.some((key) => !name_pattern.test(key))) throw new Error('bad column name');
  const sets = keys.map((key) => `${key} = ?`).concat('updated_at = ?').join(', ');
  run(`UPDATE ${table} SET ${sets} WHERE id = ?`, ...keys.map((key) => data[key]), now_iso(), id);
};

const stamp = `DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

raw.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','coach','player','viewer')),
  is_active INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp}
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_agent TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL ${stamp}
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS sports (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  roster_limit INTEGER NOT NULL CHECK (roster_limit > 0),
  players_on_field INTEGER NOT NULL CHECK (players_on_field > 0),
  jersey_min INTEGER NOT NULL DEFAULT 0,
  jersey_max INTEGER NOT NULL DEFAULT 99,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp}
);

CREATE TABLE IF NOT EXISTS positions (
  id INTEGER PRIMARY KEY,
  sport_id INTEGER NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
  name TEXT NOT NULL COLLATE NOCASE,
  abbreviation TEXT NOT NULL COLLATE NOCASE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp},
  UNIQUE (sport_id, name),
  UNIQUE (sport_id, abbreviation)
);

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY,
  sport_id INTEGER NOT NULL REFERENCES sports(id),
  name TEXT NOT NULL COLLATE NOCASE,
  season TEXT NOT NULL,
  division TEXT NOT NULL DEFAULT 'mixed' CHECK (division IN ('men','women','mixed')),
  min_age INTEGER,
  max_age INTEGER,
  coach_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  roster_limit INTEGER CHECK (roster_limit IS NULL OR roster_limit > 0),
  home_venue TEXT,
  description TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp},
  UNIQUE (name, season)
);

CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  middle_name TEXT,
  last_name TEXT NOT NULL,
  birth_date TEXT,
  sex TEXT CHECK (sex IN ('male','female')),
  nationality TEXT,
  phone TEXT,
  address_line TEXT,
  city TEXT,
  province TEXT,
  postal_code TEXT,
  country TEXT,
  height_cm INTEGER,
  weight_kg INTEGER,
  dominant_hand TEXT CHECK (dominant_hand IN ('right','left','both')),
  blood_type TEXT,
  medical_conditions TEXT,
  allergies TEXT,
  emergency_contact_name TEXT,
  emergency_contact_relationship TEXT,
  emergency_contact_phone TEXT,
  guardian_name TEXT,
  guardian_phone TEXT,
  school TEXT,
  year_level TEXT,
  experience TEXT,
  achievements TEXT,
  preferred_sport_id INTEGER REFERENCES sports(id) ON DELETE SET NULL,
  preferred_position_id INTEGER REFERENCES positions(id) ON DELETE SET NULL,
  preferred_jersey_number INTEGER,
  photo_path TEXT,
  waiver_accepted_at TEXT,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp}
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id),
  preferred_position_id INTEGER REFERENCES positions(id) ON DELETE SET NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','withdrawn','released')),
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  review_note TEXT,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp}
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_applications_open ON applications(player_id, team_id) WHERE status IN ('pending','approved');
CREATE INDEX IF NOT EXISTS idx_applications_team ON applications(team_id, status);

CREATE TABLE IF NOT EXISTS roster_entries (
  id INTEGER PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id),
  application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL,
  position_id INTEGER NOT NULL REFERENCES positions(id),
  jersey_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','injured','suspended','inactive')),
  is_captain INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL ${stamp},
  left_at TEXT,
  left_reason TEXT,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp}
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_roster_jersey ON roster_entries(team_id, jersey_number) WHERE left_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_roster_player ON roster_entries(team_id, player_id) WHERE left_at IS NULL;

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('practice','game','tryout','meeting','other')),
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  opponent TEXT,
  home_away TEXT CHECK (home_away IN ('home','away','neutral')),
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','cancelled','completed')),
  score_for INTEGER,
  score_against INTEGER,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp}
);
CREATE INDEX IF NOT EXISTS idx_events_team_start ON events(team_id, start_at);

CREATE TABLE IF NOT EXISTS event_attendance (
  id INTEGER PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  rsvp TEXT CHECK (rsvp IN ('going','not_going','maybe')),
  attendance TEXT CHECK (attendance IN ('present','absent','late','excused')),
  note TEXT,
  created_at TEXT NOT NULL ${stamp},
  updated_at TEXT NOT NULL ${stamp},
  UNIQUE (event_id, player_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id INTEGER,
  detail TEXT,
  created_at TEXT NOT NULL ${stamp}
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
`);

const has_column = (table: string, column: string) =>
  (raw.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).some((item) => item.name === column);

if (!has_column('roster_entries', 'prev_id')) raw.exec('ALTER TABLE roster_entries ADD COLUMN prev_id INTEGER REFERENCES roster_entries(id) ON DELETE SET NULL');
if (!has_column('roster_entries', 'next_id')) raw.exec('ALTER TABLE roster_entries ADD COLUMN next_id INTEGER REFERENCES roster_entries(id) ON DELETE SET NULL');
if (!has_column('teams', 'lineup_head_id')) raw.exec('ALTER TABLE teams ADD COLUMN lineup_head_id INTEGER REFERENCES roster_entries(id) ON DELETE SET NULL');
if (!has_column('teams', 'lineup_tail_id')) raw.exec('ALTER TABLE teams ADD COLUMN lineup_tail_id INTEGER REFERENCES roster_entries(id) ON DELETE SET NULL');
