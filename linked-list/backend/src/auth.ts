import crypto from 'node:crypto';
import http from 'node:http';
import { config } from './config';
import { all, get, run, now_iso } from './db';
import { Ctx, User } from './http';
import { ApiError } from './errors';

const SCRYPT = { N: 16384, r: 8, p: 1 };

export const hash_password = (password: string) => {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password, salt, 64, SCRYPT);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
};

export const verify_password = (password: string, stored: string) => {
  const [scheme, salt_hex, key_hex] = stored.split('$');
  if (scheme !== 'scrypt' || !salt_hex || !key_hex) return false;
  const expected = Buffer.from(key_hex, 'hex');
  const actual = crypto.scryptSync(password, Buffer.from(salt_hex, 'hex'), expected.length, SCRYPT);
  return crypto.timingSafeEqual(actual, expected);
};

const sha = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

export const create_session = (user_id: number, user_agent: string | undefined) => {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + config.session_days * 86400000).toISOString();
  run('INSERT INTO sessions (token_hash, user_id, user_agent, expires_at) VALUES (?,?,?,?)', sha(token), user_id, user_agent?.slice(0, 200) ?? null, expires);
  return { token, max_age: config.session_days * 86400 };
};

export const destroy_session = (token: string) => {
  run('DELETE FROM sessions WHERE token_hash = ?', sha(token));
};

export const destroy_user_sessions = (user_id: number, except_token?: string | null) => {
  if (except_token) run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', user_id, sha(except_token));
  else run('DELETE FROM sessions WHERE user_id = ?', user_id);
};

export const read_cookie = (req: http.IncomingMessage, name: string) => {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
};

export const session_cookie = (token: string, max_age: number, secure: boolean) =>
  `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${max_age}${secure ? '; Secure' : ''}`;

export const clear_cookie = (secure: boolean) => `sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure ? '; Secure' : ''}`;

export const resolve_user = (req: http.IncomingMessage): User | null => {
  const token = read_cookie(req, 'sid');
  if (!token) return null;
  const row = get(
    `SELECT u.id, u.email, u.display_name, u.role, u.is_active, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
    sha(token),
  );
  if (!row || !row.is_active) return null;
  if (row.expires_at < now_iso()) {
    destroy_session(token);
    return null;
  }
  return { id: row.id, email: row.email, display_name: row.display_name, role: row.role, is_active: true };
};

export const current_token = (ctx: Ctx) => read_cookie(ctx.req, 'sid');

export const purge_expired_sessions = () => {
  run('DELETE FROM sessions WHERE expires_at < ?', now_iso());
};

const attempts = new Map<string, { count: number; reset: number }>();

export const throttle_login = (key: string) => {
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.reset > now && entry.count >= 10) {
    throw new ApiError(429, 'too_many_attempts', 'Too many sign in attempts. Try again in a few minutes.');
  }
};

export const record_login_failure = (key: string) => {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.reset <= now) attempts.set(key, { count: 1, reset: now + 15 * 60000 });
  else entry.count += 1;
};

export const clear_login_failures = (key: string) => {
  attempts.delete(key);
};

export const active_admin_count = () => Number(get("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1")?.n ?? 0);

export const list_users_by_role = (role: string) => all('SELECT id, display_name FROM users WHERE role = ? AND is_active = 1 ORDER BY display_name', role);
