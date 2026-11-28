import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { all, get, now_iso, update_row, Row } from '../db';
import { config } from '../config';
import { conflict, forbidden, invalid, not_found } from '../errors';
import { route } from '../http';
import type { Ctx, User } from '../http';
import { age_on, audit, like, paging, photo_url, player_id_of } from '../util';
import { parse, Spec } from '../validate';
import { page_reply } from '../http';

export const SEX = ['male', 'female'];

export const player_specs: Spec[] = [
  { key: 'first_name', label: 'First Name', type: 'text', required: true, max: 60 },
  { key: 'middle_name', label: 'Middle Name', type: 'text', max: 60 },
  { key: 'last_name', label: 'Last Name', type: 'text', required: true, max: 60 },
  { key: 'birth_date', label: 'Birth Date', type: 'date', required: true },
  { key: 'sex', label: 'Sex', type: 'enum', required: true, values: SEX },
  { key: 'nationality', label: 'Nationality', type: 'text', max: 60 },
  { key: 'phone', label: 'Phone', type: 'phone', required: true },
  { key: 'address_line', label: 'Address', type: 'text', max: 200 },
  { key: 'city', label: 'City', type: 'text', max: 80 },
  { key: 'province', label: 'Province', type: 'text', max: 80 },
  { key: 'postal_code', label: 'Postal Code', type: 'text', max: 20 },
  { key: 'country', label: 'Country', type: 'text', max: 80 },
  { key: 'height_cm', label: 'Height', type: 'int', min: 80, max: 250 },
  { key: 'weight_kg', label: 'Weight', type: 'int', min: 20, max: 250 },
  { key: 'dominant_hand', label: 'Dominant Hand', type: 'enum', values: ['right', 'left', 'both'] },
  { key: 'blood_type', label: 'Blood Type', type: 'enum', values: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
  { key: 'medical_conditions', label: 'Medical Conditions', type: 'text', max: 1000 },
  { key: 'allergies', label: 'Allergies', type: 'text', max: 500 },
  { key: 'emergency_contact_name', label: 'Emergency Contact Name', type: 'text', required: true, max: 100 },
  { key: 'emergency_contact_relationship', label: 'Emergency Contact Relationship', type: 'text', required: true, max: 60 },
  { key: 'emergency_contact_phone', label: 'Emergency Contact Phone', type: 'phone', required: true },
  { key: 'guardian_name', label: 'Guardian Name', type: 'text', max: 100 },
  { key: 'guardian_phone', label: 'Guardian Phone', type: 'phone' },
  { key: 'school', label: 'School', type: 'text', max: 120 },
  { key: 'year_level', label: 'Year Level', type: 'text', max: 40 },
  { key: 'experience', label: 'Experience', type: 'text', max: 1000 },
  { key: 'achievements', label: 'Achievements', type: 'text', max: 1000 },
  { key: 'preferred_sport_id', label: 'Preferred Sport', type: 'int', min: 1 },
  { key: 'preferred_position_id', label: 'Preferred Position', type: 'int', min: 1 },
  { key: 'preferred_jersey_number', label: 'Preferred Jersey Number', type: 'int', min: 0, max: 99 },
];

export const check_player_rules = (data: Row, current: Row | null = null) => {
  const fields: Record<string, string> = {};
  const merged = { ...(current ?? {}), ...data };
  if (data.birth_date) {
    if (data.birth_date > now_iso().slice(0, 10)) fields.birth_date = 'Birth Date cannot be in the future.';
    else {
      const age = age_on(data.birth_date) ?? 0;
      if (age < 5 || age > 80) fields.birth_date = 'Age must be between 5 and 80.';
    }
  }
  const age = age_on(merged.birth_date);
  if (age !== null && age < 18 && (!merged.guardian_name || !merged.guardian_phone)) {
    if ('guardian_name' in data || 'guardian_phone' in data || !current || 'birth_date' in data) {
      if (!merged.guardian_name) fields.guardian_name = 'Guardian Name is required for players under 18.';
      if (!merged.guardian_phone) fields.guardian_phone = 'Guardian Phone is required for players under 18.';
    }
  }
  if (merged.preferred_position_id) {
    const position = get('SELECT sport_id FROM positions WHERE id = ?', merged.preferred_position_id);
    if (!position) fields.preferred_position_id = 'Choose a valid Preferred Position.';
    else if (merged.preferred_sport_id && position.sport_id !== merged.preferred_sport_id) {
      fields.preferred_position_id = 'Preferred Position does not belong to the Preferred Sport.';
    } else if (!merged.preferred_sport_id) fields.preferred_sport_id = 'Choose a Preferred Sport first.';
  }
  if (merged.preferred_sport_id && !get('SELECT 1 FROM sports WHERE id = ?', merged.preferred_sport_id)) {
    fields.preferred_sport_id = 'Choose a valid Preferred Sport.';
  }
  if (Object.keys(fields).length) throw invalid('Check the highlighted fields.', fields);
};

export const can_view_player = (user: User, player_id: number) => {
  if (user.role === 'admin') return true;
  if (user.role === 'player') return player_id_of(user) === player_id;
  if (user.role === 'coach') {
    return Boolean(
      get(
        `SELECT 1 FROM teams t WHERE t.coach_id = ? AND (
           EXISTS (SELECT 1 FROM applications a WHERE a.team_id = t.id AND a.player_id = ?)
        OR EXISTS (SELECT 1 FROM roster_entries r WHERE r.team_id = t.id AND r.player_id = ?)) LIMIT 1`,
        user.id,
        player_id,
        player_id,
      ),
    );
  }
  return false;
};

export const present_player = (row: Row) => {
  const { photo_path, ...rest } = row;
  return { ...rest, age: age_on(row.birth_date), photo_url: photo_url(photo_path) };
};

const SELECT_PLAYER = `
  SELECT p.*, u.email, ps.name AS preferred_sport_name, pp.name AS preferred_position_name
    FROM players p
    JOIN users u ON u.id = p.user_id
    LEFT JOIN sports ps ON ps.id = p.preferred_sport_id
    LEFT JOIN positions pp ON pp.id = p.preferred_position_id`;

export const create_player_row = (user_id: number, data: Row) => {
  const keys = ['user_id', ...Object.keys(data), 'waiver_accepted_at'];
  const values = [user_id, ...Object.values(data), now_iso()];
  const sql = `INSERT INTO players (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
  return sql_run(sql, values);
};

import { run } from '../db';
const sql_run = (sql: string, values: unknown[]) => run(sql, ...values).id;

const detail = (player_id: number) => {
  const row = get(`${SELECT_PLAYER} WHERE p.id = ?`, player_id);
  if (!row) throw not_found('Player not found.');
  return row;
};

route('GET', '/api/players', ['admin', 'coach'], (ctx) => {
  const { page, page_size, offset } = paging(ctx.query);
  const where: string[] = [];
  const params: unknown[] = [];
  if (ctx.user!.role === 'coach') {
    where.push(
      `(p.id IN (SELECT a.player_id FROM applications a JOIN teams t ON t.id = a.team_id WHERE t.coach_id = ?)
     OR p.id IN (SELECT r.player_id FROM roster_entries r JOIN teams t ON t.id = r.team_id WHERE t.coach_id = ?))`,
    );
    params.push(ctx.user!.id, ctx.user!.id);
  }
  const q = ctx.query.get('q');
  if (q) {
    where.push(`(p.first_name || ' ' || p.last_name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')`);
    params.push(like(q), like(q));
  }
  const sport_id = Number(ctx.query.get('sport_id'));
  if (sport_id) {
    where.push('p.preferred_sport_id = ?');
    params.push(sport_id);
  }
  const state = ctx.query.get('state');
  if (state === 'rostered') where.push('EXISTS (SELECT 1 FROM roster_entries r WHERE r.player_id = p.id AND r.left_at IS NULL)');
  if (state === 'pending') where.push("EXISTS (SELECT 1 FROM applications a WHERE a.player_id = p.id AND a.status = 'pending')");
  if (state === 'free') where.push('NOT EXISTS (SELECT 1 FROM roster_entries r WHERE r.player_id = p.id AND r.left_at IS NULL)');
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number(get(`SELECT COUNT(*) AS n FROM players p JOIN users u ON u.id = p.user_id ${clause}`, ...params)?.n ?? 0);
  const rows = all(
    `SELECT p.id, p.first_name, p.middle_name, p.last_name, p.birth_date, p.sex, p.phone, p.photo_path, p.preferred_sport_id,
            u.email, ps.name AS preferred_sport_name, pp.name AS preferred_position_name,
            (SELECT COUNT(*) FROM applications a WHERE a.player_id = p.id AND a.status = 'pending') AS pending_applications,
            (SELECT group_concat(t.name || ' #' || r.jersey_number, ', ') FROM roster_entries r JOIN teams t ON t.id = r.team_id
              WHERE r.player_id = p.id AND r.left_at IS NULL) AS current_teams
       FROM players p JOIN users u ON u.id = p.user_id
       LEFT JOIN sports ps ON ps.id = p.preferred_sport_id
       LEFT JOIN positions pp ON pp.id = p.preferred_position_id
       ${clause} ORDER BY p.last_name, p.first_name LIMIT ? OFFSET ?`,
    ...params,
    page_size,
    offset,
  ).map((row) => {
    const { photo_path, ...rest } = row;
    return { ...rest, age: age_on(row.birth_date), photo_url: photo_url(photo_path) };
  });
  return page_reply(rows, { page, page_size, total });
});

route('GET', '/api/players/me', ['player'], (ctx) => {
  const id = player_id_of(ctx.user!);
  if (!id) throw not_found('Player profile not found.');
  return present_player(detail(id));
});

route('GET', '/api/players/:id', ['admin', 'coach', 'player'], (ctx) => {
  const id = Number(ctx.params.id);
  if (!can_view_player(ctx.user!, id)) throw forbidden();
  const player = present_player(detail(id));
  const applications = all(
    `SELECT a.id, a.status, a.message, a.review_note, a.reviewed_at, a.created_at, t.id AS team_id, t.name AS team_name, t.season, s.name AS sport_name
       FROM applications a JOIN teams t ON t.id = a.team_id JOIN sports s ON s.id = t.sport_id
      WHERE a.player_id = ? ORDER BY a.created_at DESC`,
    id,
  );
  const roster = all(
    `SELECT r.id, r.jersey_number, r.status, r.is_captain, r.joined_at, r.left_at, r.left_reason, t.id AS team_id, t.name AS team_name, t.season,
            s.name AS sport_name, p.name AS position_name, p.abbreviation AS position_abbreviation
       FROM roster_entries r JOIN teams t ON t.id = r.team_id JOIN sports s ON s.id = t.sport_id JOIN positions p ON p.id = r.position_id
      WHERE r.player_id = ? ORDER BY r.left_at IS NOT NULL, r.joined_at DESC`,
    id,
  );
  return { ...player, applications, roster };
});

route('PUT', '/api/players/:id', ['admin', 'player'], (ctx) => {
  const id = Number(ctx.params.id);
  if (!can_view_player(ctx.user!, id)) throw forbidden();
  const current = detail(id);
  const data = parse(ctx.body, player_specs, true);
  if (ctx.body.preferred_sport_id !== undefined && !('preferred_position_id' in ctx.body) && data.preferred_sport_id !== current.preferred_sport_id) {
    data.preferred_position_id = null;
  }
  check_player_rules(data, current);
  update_row('players', id, data);
  audit(ctx.user, 'update', 'player', id, { fields: Object.keys(data) });
  return present_player(detail(id));
});

const IMAGE_TYPES: Record<string, { ext: string; magic: number[] }> = {
  'image/jpeg': { ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
  'image/png': { ext: 'png', magic: [0x89, 0x50, 0x4e, 0x47] },
  'image/webp': { ext: 'webp', magic: [0x52, 0x49, 0x46, 0x46] },
};

const player_dir = () => path.join(config.upload_dir, 'players');

route(
  'POST',
  '/api/players/:id/photo',
  ['admin', 'player'],
  (ctx) => {
    const id = Number(ctx.params.id);
    if (!can_view_player(ctx.user!, id)) throw forbidden();
    const current = detail(id);
    const type = String(ctx.req.headers['content-type'] ?? '').split(';')[0].trim();
    const spec = IMAGE_TYPES[type];
    const body = ctx.raw ?? Buffer.alloc(0);
    if (!spec) throw invalid('Use a JPEG, PNG or WebP image.', { photo: 'Use a JPEG, PNG or WebP image.' });
    if (!body.length || body.length > 2 * 1024 * 1024) throw invalid('Image must be 2 MB or smaller.', { photo: 'Image must be 2 MB or smaller.' });
    if (!spec.magic.every((byte, index) => body[index] === byte)) throw invalid('The file is not a valid image.', { photo: 'The file is not a valid image.' });
    const file = `${id}-${crypto.randomBytes(6).toString('hex')}.${spec.ext}`;
    fs.writeFileSync(path.join(player_dir(), file), body);
    if (current.photo_path) fs.rmSync(path.join(player_dir(), current.photo_path), { force: true });
    update_row('players', id, { photo_path: file });
    audit(ctx.user, 'photo_update', 'player', id);
    return { photo_url: photo_url(file) };
  },
  true,
);

route('DELETE', '/api/players/:id/photo', ['admin', 'player'], (ctx) => {
  const id = Number(ctx.params.id);
  if (!can_view_player(ctx.user!, id)) throw forbidden();
  const current = detail(id);
  if (current.photo_path) fs.rmSync(path.join(player_dir(), current.photo_path), { force: true });
  update_row('players', id, { photo_path: null });
  return { photo_url: null };
});

route('GET', '/api/files/players/:file', 'any', (ctx) => {
  const file = ctx.params.file;
  if (!/^[0-9]+-[a-f0-9]{12}\.(jpg|png|webp)$/.test(file)) throw not_found();
  const full = path.join(player_dir(), file);
  if (!fs.existsSync(full)) throw not_found();
  const ext = file.split('.').pop()!;
  const body = fs.readFileSync(full);
  ctx.res.statusCode = 200;
  ctx.res.setHeader('Content-Type', ext === 'jpg' ? 'image/jpeg' : `image/${ext}`);
  ctx.res.setHeader('Cache-Control', 'private, max-age=3600');
  ctx.res.setHeader('Content-Length', body.length);
  ctx.res.end(body);
});

export type { Ctx };
