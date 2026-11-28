import path from "node:path";
import { fileURLToPath } from "node:url";

const backend_root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

try {
  process.loadEnvFile(path.join(backend_root, ".env"));
} catch {
  /* optional file */
}

function read_int(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const env = {
  port: read_int("PORT", 4000),
  host: process.env.HOST ?? "0.0.0.0",
  db_path: path.resolve(backend_root, process.env.DB_PATH ?? "data/dave_coronel.sqlite"),
  cookie_name: process.env.COOKIE_NAME ?? "dc_session",
  session_days: read_int("SESSION_DAYS", 7),
  cookie_secure: process.env.COOKIE_SECURE === "true",
  seed_password: process.env.SEED_PASSWORD ?? "Password123",
};
