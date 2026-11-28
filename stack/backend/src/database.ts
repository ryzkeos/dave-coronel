import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { database_file } from './paths.js';

const migrations: string[] = [
  `
  CREATE TABLE programs (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE year_levels (
    id TEXT PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 6),
    description TEXT NOT NULL DEFAULT '',
    UNIQUE (program_id, level)
  );
  CREATE TABLE semesters (
    id TEXT PRIMARY KEY,
    year_level_id TEXT NOT NULL REFERENCES year_levels(id) ON DELETE CASCADE,
    term INTEGER NOT NULL CHECK (term BETWEEN 1 AND 3),
    description TEXT NOT NULL DEFAULT '',
    UNIQUE (year_level_id, term)
  );
  CREATE TABLE courses (
    id TEXT PRIMARY KEY,
    semester_id TEXT NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
    code TEXT NOT NULL COLLATE NOCASE,
    title TEXT NOT NULL,
    units REAL NOT NULL DEFAULT 3,
    lecture_hours INTEGER NOT NULL DEFAULT 0,
    lab_hours INTEGER NOT NULL DEFAULT 0,
    prerequisites TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    UNIQUE (semester_id, code)
  );
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'user')),
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_year_levels_program ON year_levels(program_id);
  CREATE INDEX idx_semesters_year ON semesters(year_level_id);
  CREATE INDEX idx_courses_semester ON courses(semester_id);
  `,
];

mkdirSync(path.dirname(database_file), { recursive: true });

export const db = new DatabaseSync(database_file);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');
db.exec('PRAGMA busy_timeout = 5000');
db.function('ulower', { deterministic: true }, (value) => (value === null ? null : String(value).toLowerCase()));

export type Params = SQLInputValue[];

export function transaction<T>(work: () => T): T {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function run_migrations(): void {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let version = row.user_version; version < migrations.length; version += 1) {
    transaction(() => {
      db.exec(migrations[version]!);
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

run_migrations();

export function close_database(): void {
  db.close();
}
