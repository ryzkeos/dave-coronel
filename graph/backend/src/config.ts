import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const backend_root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const bool_flag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const valid_timezone = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'invalid timezone');

const env_schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4005),
  DATABASE_PATH: z.string().min(1).default('data/contact_tracing.sqlite'),
  CORS_ALLOW_LAN: z.enum(['true', 'false']).default('true'),
  FRONTEND_PORT: z.coerce.number().int().min(1).max(65535).default(6005),
  CORS_ORIGINS: z.string().min(1).default('http://localhost:6005,http://127.0.0.1:6005'),
  COOKIE_SECURE: bool_flag,
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  APP_TIMEZONE: valid_timezone.default('Asia/Manila'),
});

const parsed = env_schema.safeParse(process.env);

if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  console.error(`invalid environment configuration\n${lines.join('\n')}`);
  process.exit(1);
}

const env = parsed.data;

export const config = {
  node_env: env.NODE_ENV,
  host: env.HOST,
  port: env.PORT,
  database_path: path.resolve(backend_root, env.DATABASE_PATH),
  cors_allow_lan: env.CORS_ALLOW_LAN === 'true',
  frontend_port: env.FRONTEND_PORT,
  cors_origins: env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  cookie_secure: env.COOKIE_SECURE,
  session_ttl_ms: env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  bcrypt_rounds: env.BCRYPT_ROUNDS,
  timezone: env.APP_TIMEZONE,
} as const;

const LAN_HOST = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})$/;

export function is_allowed_origin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (config.cors_origins.includes(origin)) return true;
  if (!config.cors_allow_lan) return false;
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' && url.port === String(config.frontend_port) && LAN_HOST.test(url.hostname);
  } catch {
    return false;
  }
}
