import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";
import { schema_sql } from "./schema.js";

fs.mkdirSync(path.dirname(env.db_path), { recursive: true });

export const db = new Database(env.db_path);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(schema_sql);

const user_columns = (db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).map((column) => column.name);
for (const [name, type] of [["avatar", "BLOB"], ["avatar_type", "TEXT"], ["avatar_updated_at", "TEXT"]] as const) {
  if (!user_columns.includes(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${type}`);
}

export function get_one<T>(sql: string, ...params: unknown[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}

export function get_all<T>(sql: string, ...params: unknown[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}

export function run(sql: string, ...params: unknown[]) {
  return db.prepare(sql).run(...params);
}
