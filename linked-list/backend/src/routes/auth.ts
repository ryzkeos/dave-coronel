import { get, insert_row, now_iso, run, tx, update_row } from '../db';
import { ApiError, conflict, invalid } from '../errors';
import { Reply, route } from '../http';
import { clear_cookie, clear_login_failures, create_session, current_token, destroy_session, destroy_user_sessions, hash_password, record_login_failure, session_cookie, throttle_login, verify_password } from '../auth';
import { audit, player_id_of } from '../util';
import { check_password, parse } from '../validate';
import { check_player_rules, create_player_row, player_specs } from './players';

const me = (user_id: number) => {
  const user = get('SELECT id, email, display_name, role, is_active, last_login_at FROM users WHERE id = ?', user_id)!;
  return { ...user, player_id: player_id_of({ id: user_id } as any) ?? null };
};

route('POST', '/api/auth/register', 'public', (ctx) => {
  const errors: Record<string, string> = {};
  let email_data: Record<string, any> = {};
  try {
    email_data = parse(ctx.body, [{ key: 'email', label: 'Email', type: 'email', required: true }]);
  } catch (error) {
    if (error instanceof ApiError && error.fields) Object.assign(errors, error.fields);
  }
  try {
    check_password(ctx.body.password);
  } catch (error) {
    if (error instanceof ApiError && error.fields) Object.assign(errors, error.fields);
  }
  if (ctx.body.password !== ctx.body.confirm_password) errors.confirm_password = 'Passwords do not match.';
  if (ctx.body.accept_waiver !== true) errors.accept_waiver = 'You must accept the waiver to register.';
  let data: Record<string, any> = {};
  try {
    data = parse(ctx.body, player_specs);
  } catch (error) {
    if (error instanceof ApiError && error.fields) Object.assign(errors, error.fields);
  }
  if (!Object.keys(errors).length) {
    try {
      check_player_rules(data);
    } catch (error) {
      if (error instanceof ApiError && error.fields) Object.assign(errors, error.fields);
    }
  }
  if (Object.keys(errors).length) throw invalid('Check the highlighted fields.', errors);
  if (get('SELECT 1 FROM users WHERE email = ?', email_data.email)) throw conflict('That email is already registered.', { email: 'That email is already registered.' });

  const user_id = tx(() => {
    const display = `${data.first_name} ${data.last_name}`;
    const id = insert_row('users', { email: email_data.email, password_hash: hash_password(ctx.body.password), display_name: display, role: 'player' });
    create_player_row(id, data);
    return id;
  });
  audit({ id: user_id } as any, 'register', 'user', user_id);
  const session = create_session(user_id, ctx.req.headers['user-agent']);
  run('UPDATE users SET last_login_at = ? WHERE id = ?', now_iso(), user_id);
  return new Reply(201, me(user_id), undefined, { 'Set-Cookie': session_cookie(session.token, session.max_age, ctx.secure) });
});

route('POST', '/api/auth/login', 'public', (ctx) => {
  const email = typeof ctx.body.email === 'string' ? ctx.body.email.trim().toLowerCase() : '';
  const password = typeof ctx.body.password === 'string' ? ctx.body.password : '';
  const fields: Record<string, string> = {};
  if (!email) fields.email = 'Email is required.';
  if (!password) fields.password = 'Password is required.';
  if (Object.keys(fields).length) throw invalid('Check the highlighted fields.', fields);
  const key = `${ctx.req.socket.remoteAddress}|${email}`;
  throttle_login(key);
  const user = get('SELECT id, password_hash, is_active FROM users WHERE email = ?', email);
  const ok = user ? verify_password(password, user.password_hash) : verify_password(password, 'scrypt$00$00');
  if (!user || !ok) {
    record_login_failure(key);
    throw new ApiError(401, 'invalid_credentials', 'Email or password is incorrect.');
  }
  if (!user.is_active) throw new ApiError(403, 'account_disabled', 'This account is disabled. Contact the team admin.');
  clear_login_failures(key);
  const session = create_session(user.id, ctx.req.headers['user-agent']);
  run('UPDATE users SET last_login_at = ? WHERE id = ?', now_iso(), user.id);
  return new Reply(200, me(user.id), undefined, { 'Set-Cookie': session_cookie(session.token, session.max_age, ctx.secure) });
});

route('POST', '/api/auth/logout', 'public', (ctx) => {
  const token = current_token(ctx);
  if (token) destroy_session(token);
  return new Reply(200, { ok: true }, undefined, { 'Set-Cookie': clear_cookie(ctx.secure) });
});

route('GET', '/api/auth/me', 'any', (ctx) => me(ctx.user!.id));

route('PUT', '/api/auth/me', 'any', (ctx) => {
  const data = parse(ctx.body, [{ key: 'display_name', label: 'Display Name', type: 'text', required: true, max: 100 }], true);
  update_row('users', ctx.user!.id, data);
  return me(ctx.user!.id);
});

route('POST', '/api/auth/password', 'any', (ctx) => {
  const user = get('SELECT password_hash FROM users WHERE id = ?', ctx.user!.id)!;
  if (typeof ctx.body.current_password !== 'string' || !verify_password(ctx.body.current_password, user.password_hash)) {
    throw invalid('Check the highlighted fields.', { current_password: 'Current Password is incorrect.' });
  }
  const next = check_password(ctx.body.new_password, 'new_password');
  update_row('users', ctx.user!.id, { password_hash: hash_password(next) });
  destroy_user_sessions(ctx.user!.id, current_token(ctx));
  audit(ctx.user, 'password_change', 'user', ctx.user!.id);
  return { ok: true };
});
