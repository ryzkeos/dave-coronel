import { all, get, insert_row, run, update_row } from '../db';
import { conflict, invalid, not_found } from '../errors';
import { created, route } from '../http';
import { audit } from '../util';
import { parse, Spec } from '../validate';

const sport_specs: Spec[] = [
  { key: 'name', label: 'Sport Name', type: 'text', required: true, max: 60 },
  { key: 'roster_limit', label: 'Roster Limit', type: 'int', required: true, min: 1, max: 200 },
  { key: 'players_on_field', label: 'Players On Field', type: 'int', required: true, min: 1, max: 50 },
  { key: 'jersey_min', label: 'Lowest Jersey Number', type: 'int', min: 0, max: 999 },
  { key: 'jersey_max', label: 'Highest Jersey Number', type: 'int', min: 0, max: 999 },
];

const position_specs: Spec[] = [
  { key: 'name', label: 'Position Name', type: 'text', required: true, max: 60 },
  { key: 'abbreviation', label: 'Abbreviation', type: 'text', required: true, max: 6 },
  { key: 'sort_order', label: 'Sort Order', type: 'int', min: 0, max: 999 },
];

const list_sports = (include_inactive: boolean) => {
  const sports = all(
    `SELECT s.*, (SELECT COUNT(*) FROM teams t WHERE t.sport_id = s.id AND t.is_active = 1) AS team_count
       FROM sports s ${include_inactive ? '' : 'WHERE s.is_active = 1'} ORDER BY s.name`,
  );
  const positions = all('SELECT * FROM positions ORDER BY sort_order, name');
  return sports.map((sport): Record<string, any> => ({ ...sport, positions: positions.filter((position) => position.sport_id === sport.id) }));
};

const sport_rules = (data: Record<string, any>, current: Record<string, any> | null) => {
  const merged: Record<string, any> = { jersey_min: 0, jersey_max: 99, ...(current ?? {}), ...data };
  const fields: Record<string, string> = {};
  if (merged.jersey_min > merged.jersey_max) fields.jersey_max = 'Highest Jersey Number must be at least the lowest.';
  if (merged.players_on_field > merged.roster_limit) fields.players_on_field = 'Players On Field cannot exceed the Roster Limit.';
  if (Object.keys(fields).length) throw invalid('Check the highlighted fields.', fields);
};

route('GET', '/api/sports', 'public', (ctx) => list_sports(ctx.user?.role === 'admin' && ctx.query.get('all') === '1'));

route('POST', '/api/sports', ['admin'], (ctx) => {
  const data = parse(ctx.body, sport_specs);
  data.jersey_min ??= 0;
  data.jersey_max ??= 99;
  sport_rules(data, null);
  if (get('SELECT 1 FROM sports WHERE name = ?', data.name)) throw conflict('That sport already exists.', { name: 'That sport already exists.' });
  const id = insert_row('sports', data);
  audit(ctx.user, 'create', 'sport', id, { name: data.name });
  return created(list_sports(true).find((sport) => sport.id === id));
});

route('PUT', '/api/sports/:id', ['admin'], (ctx) => {
  const id = Number(ctx.params.id);
  const current = get('SELECT * FROM sports WHERE id = ?', id);
  if (!current) throw not_found('Sport not found.');
  const data = parse(ctx.body, sport_specs, true);
  if (typeof ctx.body.is_active === 'boolean') data.is_active = ctx.body.is_active;
  sport_rules(data, current);
  if (data.name && data.name.toLowerCase() !== current.name.toLowerCase() && get('SELECT 1 FROM sports WHERE name = ?', data.name)) {
    throw conflict('That sport already exists.', { name: 'That sport already exists.' });
  }
  if (data.roster_limit !== undefined || data.jersey_min !== undefined || data.jersey_max !== undefined) {
    const over = get(
      `SELECT t.name, COUNT(r.id) AS n FROM teams t JOIN roster_entries r ON r.team_id = t.id AND r.left_at IS NULL
        WHERE t.sport_id = ? AND t.roster_limit IS NULL GROUP BY t.id HAVING n > ? LIMIT 1`,
      id,
      data.roster_limit ?? current.roster_limit,
    );
    if (over) throw conflict(`${over.name} already has more players than this limit.`, { roster_limit: `${over.name} already has ${over.n} players.` });
    const jersey_min = data.jersey_min ?? current.jersey_min;
    const jersey_max = data.jersey_max ?? current.jersey_max;
    const out = get(
      `SELECT r.jersey_number FROM roster_entries r JOIN teams t ON t.id = r.team_id
        WHERE t.sport_id = ? AND r.left_at IS NULL AND (r.jersey_number < ? OR r.jersey_number > ?) LIMIT 1`,
      id,
      jersey_min,
      jersey_max,
    );
    if (out) throw conflict(`Jersey number ${out.jersey_number} is in use outside the new range.`, { jersey_max: 'A rostered jersey number is outside this range.' });
  }
  update_row('sports', id, data);
  audit(ctx.user, 'update', 'sport', id, data);
  return list_sports(true).find((sport) => sport.id === id);
});

route('DELETE', '/api/sports/:id', ['admin'], (ctx) => {
  const id = Number(ctx.params.id);
  if (!get('SELECT 1 FROM sports WHERE id = ?', id)) throw not_found('Sport not found.');
  if (get('SELECT 1 FROM teams WHERE sport_id = ?', id)) throw conflict('This sport has teams. Disable it instead.');
  run('UPDATE players SET preferred_sport_id = NULL, preferred_position_id = NULL WHERE preferred_sport_id = ?', id);
  run('DELETE FROM sports WHERE id = ?', id);
  audit(ctx.user, 'delete', 'sport', id);
});

route('POST', '/api/sports/:id/positions', ['admin'], (ctx) => {
  const sport_id = Number(ctx.params.id);
  if (!get('SELECT 1 FROM sports WHERE id = ?', sport_id)) throw not_found('Sport not found.');
  const data = parse(ctx.body, position_specs);
  const clash = get('SELECT 1 FROM positions WHERE sport_id = ? AND (name = ? OR abbreviation = ?)', sport_id, data.name, data.abbreviation);
  if (clash) throw conflict('That position or abbreviation already exists for this sport.', { name: 'That position or abbreviation already exists.' });
  const id = insert_row('positions', { ...data, sport_id, sort_order: data.sort_order ?? 0 });
  audit(ctx.user, 'create', 'position', id, { sport_id, name: data.name });
  return created(get('SELECT * FROM positions WHERE id = ?', id));
});

route('PUT', '/api/positions/:id', ['admin'], (ctx) => {
  const id = Number(ctx.params.id);
  const current = get('SELECT * FROM positions WHERE id = ?', id);
  if (!current) throw not_found('Position not found.');
  const data = parse(ctx.body, position_specs, true);
  const clash = get(
    'SELECT 1 FROM positions WHERE sport_id = ? AND id <> ? AND (name = ? OR abbreviation = ?)',
    current.sport_id,
    id,
    data.name ?? current.name,
    data.abbreviation ?? current.abbreviation,
  );
  if (clash) throw conflict('That position or abbreviation already exists for this sport.', { name: 'That position or abbreviation already exists.' });
  update_row('positions', id, data);
  audit(ctx.user, 'update', 'position', id, data);
  return get('SELECT * FROM positions WHERE id = ?', id);
});

route('DELETE', '/api/positions/:id', ['admin'], (ctx) => {
  const id = Number(ctx.params.id);
  if (!get('SELECT 1 FROM positions WHERE id = ?', id)) throw not_found('Position not found.');
  if (get('SELECT 1 FROM roster_entries WHERE position_id = ?', id)) throw conflict('This position is used on a roster and cannot be deleted.');
  run('UPDATE players SET preferred_position_id = NULL WHERE preferred_position_id = ?', id);
  run('UPDATE applications SET preferred_position_id = NULL WHERE preferred_position_id = ?', id);
  run('DELETE FROM positions WHERE id = ?', id);
  audit(ctx.user, 'delete', 'position', id);
});
