import { env } from "../config/env.js";
import { db, get_one, run } from "./connection.js";
import { schema_sql, table_names } from "./schema.js";
import { hash_password } from "../utils/password.js";
import type { Role } from "../types.js";

export const day_ms = 24 * 60 * 60 * 1000;
export const iso_offset = (days: number, hours = 0) => new Date(Date.now() + days * day_ms + hours * 3600000).toISOString();

export function guard_production(command: string) {
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
    console.error(`${command} refused in production. pass --force to run it.`);
    process.exit(1);
  }
}

export function wipe_database() {
  db.pragma("foreign_keys = OFF");
  for (const table of table_names) db.exec(`DROP TABLE IF EXISTS ${table}`);
  db.pragma("foreign_keys = ON");
  db.exec(schema_sql);
  db.pragma("wal_checkpoint(TRUNCATE)");
  db.exec("VACUUM");
}

export function log_at(user_id: number, action: string, entity_type: string, entity_id: number, details: string, created_at: string) {
  run(
    "INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    user_id,
    action,
    entity_type,
    entity_id,
    details,
    created_at,
  );
}

export function add_user(first: string, last: string, email: string, id_number: string | null, role: Role, days_old: number, password: string): number {
  const created = iso_offset(-days_old);
  const result = run(
    `INSERT INTO users (first_name, last_name, email, id_number, password_hash, role, status, created_at, updated_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
    first,
    last,
    email,
    id_number,
    hash_password(password),
    role,
    created,
    created,
    days_old > 0 ? iso_offset(-1) : null,
  );
  return Number(result.lastInsertRowid);
}

export function add_node(parent_id: number | null, kind: string, name: string, description: string | null, position: number, owner: number | null, created_at: string): number {
  const result = run(
    "INSERT INTO nodes (parent_id, kind, name, description, position, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    parent_id,
    kind,
    name,
    description,
    position,
    owner,
    created_at,
    created_at,
  );
  return Number(result.lastInsertRowid);
}

export function ensure_admin(): number {
  const existing = get_one<{ id: number }>("SELECT id FROM users WHERE email = ?", env.admin_email);
  if (existing) return existing.id;
  return add_user(env.admin_first_name, env.admin_last_name, env.admin_email, null, "admin", 0, env.admin_password);
}

export function ensure_root(admin_id: number): number {
  const existing = get_one<{ id: number }>("SELECT id FROM nodes WHERE parent_id IS NULL");
  if (existing) return existing.id;
  return add_node(null, "all_subjects", "All Subjects", "Every subject in the school.", 1, admin_id, new Date().toISOString());
}
