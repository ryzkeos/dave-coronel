import path from 'node:path';

const root = path.resolve(__dirname, '..');

try {
  process.loadEnvFile(path.join(root, '.env'));
} catch {}

const list = (value: string | undefined, fallback: string) =>
  (value ?? fallback).split(',').map((item) => item.trim()).filter(Boolean);

export const config = {
  root,
  port: Number(process.env.PORT ?? 4000),
  host: process.env.HOST ?? '0.0.0.0',
  db_path: path.resolve(root, process.env.DB_PATH ?? 'data/roster.db'),
  upload_dir: path.resolve(root, process.env.UPLOAD_DIR ?? 'uploads'),
  cors_origins: list(process.env.CORS_ORIGINS, '*'),
  session_days: Number(process.env.SESSION_DAYS ?? 7),
  admin_email: process.env.ADMIN_EMAIL ?? 'admin@local.com',
  admin_password: process.env.ADMIN_PASSWORD ?? 'admin777',
  admin_name: process.env.ADMIN_NAME ?? 'John Ruenz',
};
