import { all, get, insert_row, tx, update_row } from '../db';
import { conflict, invalid, not_found } from '../errors';
import { created, page_reply, route } from '../http';
import { active_admin_count, destroy_user_sessions, hash_password } from '../auth';
import { audit, like, paging } from '../util';
import { check_password, parse } from '../validate';

const STAFF = ['admin', 'coach', 'viewer'];

route('GET', '/api/users', ['admin'], (ctx) => {
  const { page, page_size, offset } = paging(ctx.query);
  const where: string[] = [];
  const params: unknown[] = [];
  const q = ctx.query.get('q');
  if (q) {
    where.push(`(display_name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\')`);
    params.push(like(q), like(q));
  }
  const role = ctx.query.get('role');
  if (role) {
    where.push('role = ?');
    params.push(role);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number(get(`SELECT COUNT(*) AS n FROM users ${clause}`, ...params)?.n ?? 0);
  const rows = all(`SELECT id, email, display_name, role, is_active, last_login_at, created_at FROM users ${clause} ORDER BY display_name LIMIT ? OFFSET ?`, ...params, page_size, offset);
  return page_reply(rows, { page, page_size, total });
});

route('GET', '/api/users/coaches', ['admin'], () => all("SELECT id, display_name, email FROM users WHERE role = 'coach' AND is_active = 1 ORDER BY display_name"));

route('POST', '/api/users', ['admin'], (ctx) => {
  const data = parse(ctx.body, [
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'display_name', label: 'Display Name', type: 'text', required: true, max: 100 },
    { key: 'role', label: 'Role', type: 'enum', required: true, values: STAFF },
  ]);
  const password = check_password(ctx.body.password);
  if (get('SELECT 1 FROM users WHERE email = ?', data.email)) throw conflict('That email is already registered.', { email: 'That email is already registered.' });
  const id = insert_row('users', { ...data, password_hash: hash_password(password) });
  audit(ctx.user, 'create', 'user', id, { role: data.role });
  return created(get('SELECT id, email, display_name, role, is_active, created_at FROM users WHERE id = ?', id));
});

route('PUT', '/api/users/:id', ['admin'], (ctx) => {
  const id = Number(ctx.params.id);
  const user = get('SELECT * FROM users WHERE id = ?', id);
  if (!user) throw not_found('User not found.');
  const data = parse(
    ctx.body,
    [
      { key: 'display_name', label: 'Display Name', type: 'text', required: true, max: 100 },
      { key: 'role', label: 'Role', type: 'enum', required: true, values: STAFF },
    ],
    true,
  );
  if (typeof ctx.body.is_active === 'boolean') data.is_active = ctx.body.is_active;
  if (data.role && data.role !== user.role) {
    if (user.role === 'player') throw invalid('Player accounts keep the player role.', { role: 'Player accounts keep the player role.' });
    if (id === ctx.user!.id) throw conflict('You cannot change your own role.', { role: 'You cannot change your own role.' });
    if (user.role === 'admin' && active_admin_count() <= 1) throw conflict('At least one active admin is required.');
    if (user.role === 'coach' && get('SELECT 1 FROM teams WHERE coach_id = ? AND is_active = 1', id)) {
      throw conflict('Reassign this coach teams before changing the role.', { role: 'Reassign this coach teams first.' });
    }
  }
  if (data.is_active === false && user.is_active) {
    if (id === ctx.user!.id) throw conflict('You cannot disable your own account.');
    if (user.role === 'admin' && active_admin_count() <= 1) throw conflict('At least one active admin is required.');
  }
  tx(() => {
    update_row('users', id, data);
    if (data.is_active === false) destroy_user_sessions(id);
  });
  audit(ctx.user, 'update', 'user', id, data);
  return get('SELECT id, email, display_name, role, is_active, last_login_at, created_at FROM users WHERE id = ?', id);
});

route('POST', '/api/users/:id/password', ['admin'], (ctx) => {
  const id = Number(ctx.params.id);
  if (!get('SELECT 1 FROM users WHERE id = ?', id)) throw not_found('User not found.');
  const password = check_password(ctx.body.password);
  update_row('users', id, { password_hash: hash_password(password) });
  destroy_user_sessions(id);
  audit(ctx.user, 'password_reset', 'user', id);
  return { ok: true };
});
