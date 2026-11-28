import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root_dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  process.loadEnvFile(path.join(root_dir, '.env'));
} catch {}

export const database_file = path.resolve(root_dir, process.env.DATABASE_FILE ?? 'data/course_atlas.sqlite');
export const uploads_dir = path.join(path.dirname(database_file), 'uploads');
export const frontend_dist = path.resolve(root_dir, process.env.FRONTEND_DIST ?? '../frontend/dist');
