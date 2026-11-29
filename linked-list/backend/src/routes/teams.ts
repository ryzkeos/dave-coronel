import { lineup_ids, lineup_move } from '../lineup';
import { all, get, insert_row, run, tx, update_row } from '../db';
import { conflict, forbidden, invalid, not_found } from '../errors';
import { created, route } from '../http';
import { age_on, audit, coach_owns_team, effective_limit, photo_url, team_with_sport } from '../util';
import { parse, Spec } from '../validate';

const team_specs: Spec[] = [
  { key: 'name', label: 'Team Name', type: 'text', required: true, max: 80 },
  { key: 'sport_id', label: 'Sport', type: 'int', required: true, min: 1 },
  { key: 'season', label: 'Season', type: 'text', required: true, max: 20 },
  { key: 'division', label: 'Division', type: 'enum', values: ['men', 'women', 'mixed'] },
  { key: 'min_age', label: 'Minimum Age', type: 'int', min: 5, max: 80 },
  { key: 'max_age', label: 'Maximum Age', type: 'int', min: 5, max: 80 },
  { key: 'coach_id', label: 'Coach', type: 'int', min: 1 },
  { key: 'roster_limit', label: 'Roster Limit', type: 'int', min: 1, max: 200 },
  { key: 'home_venue', label: 'Home Venue', type: 'text', max: 120 },
  { key: 'description', label: 'Description', type: 'text', max: 500 },
];

const present = (team: Record<string, any>, user: { role: string; id: number }) => {
  const limit = effective_limit(team);
  const pending =
    user.role === 'admin' || (user.role === 'coach' && team.coach_id === user.id)
      ? Number(get("SELECT COUNT(*) AS n FROM applications WHERE team_id = ? AND status = 'pending'", team.id)?.n ?? 0)
      : null;
  return { ...team, roster_limit_effective: limit, open_slots: Math.max(0, limit - team.roster_count), pending_applications: pending };
};

const team_rules = (data: Record<string, any>, current: Record<string, any> | null) => {
  const merged = { ...(current ?? {}), ...data };
  const fields: Record<string, string> = {};
  if (data.sport_id && !get('SELECT 1 FROM sports WHERE id = ? AND is_active = 1', data.sport_id)) fields.sport_id = 'Choose an active Sport.';
  if (current && data.sport_id && data.sport_id !== current.sport_id && current.roster_count > 0) fields.sport_id = 'Sport cannot change once the roster has players.';
  if (data.coach_id && !get("SELECT 1 FROM users WHERE id = ? AND role = 'coach' AND is_active = 1", data.coach_id)) fields.coach_id = 'Choose an active coach.';
  if (merged.min_age && merged.max_age && merged.min_age > merged.max_age) fields.max_age = 'Maximum Age must be at least the Minimum Age.';
  if (Object.keys(fields).length) throw invalid('Check the highlighted fields.', fields);
};

export const eligibility = (team: Record<string, any>, player: Record<string, any>): string | null => {
  const age = age_on(player.birth_date);
  if (age !== null && team.min_age && age < team.min_age) return `Players must be at least ${team.min_age} years old for this team.`;
  if (age !== null && team.max_age && age > team.max_age) return `Players must be ${team.max_age} years old or younger for this team.`;
  if (team.division === 'men' && player.sex !== 'male') return 'This team is for men only.';
  if (team.division === 'women' && player.sex !== 'female') return 'This team is for women only.';
  return null;
};

route('GET', '/api/teams', 'any', (ctx) => {
  const where: string[] = [];
  const params: unknown[] = [];
  const sport_id = Number(ctx.query.get('sport_id'));
  if (sport_id) {
    where.push('t.sport_id = ?');
    params.push(sport_id);
  }
  if (ctx.query.get('mine') === '1' && ctx.user!.role === 'coach') {
    where.push('t.coach_id = ?');
    params.push(ctx.user!.id);
  }
  if (!(ctx.user!.role === 'admin' && ctx.query.get('all') === '1')) where.push('t.is_active = 1');
  const rows = all(
    `SELECT t.*, s.name AS sport_name, s.roster_limit AS sport_roster_limit, s.players_on_field, u.display_name AS coach_name,
            (SELECT COUNT(*) FROM roster_entries r WHERE r.team_id = t.id AND r.left_at IS NULL) AS roster_count
       FROM teams t JOIN sports s ON s.id = t.sport_id LEFT JOIN users u ON u.id = t.coach_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY t.is_active DESC, t.season DESC, t.name`,
    ...params,
  );
  return rows.map((team) => present(team, ctx.user!));
});

route('GET', '/api/teams/:id', 'any', (ctx) => {
  const team = team_with_sport(Number(ctx.params.id));
  if (!team) throw not_found('Team not found.');
  const extra = get('SELECT display_name AS coach_name FROM users WHERE id = ?', team.coach_id ?? 0);
  const sport = get('SELECT players_on_field FROM sports WHERE id = ?', team.sport_id);
  return present({ ...team, coach_name: extra?.coach_name ?? null, players_on_field: sport?.players_on_field }, ctx.user!);
});

route('GET', '/api/teams/:id/roster', 'any', (ctx) => {
  const team = team_with_sport(Number(ctx.params.id));
  if (!team) throw not_found('Team not found.');
  const staff = coach_owns_team(ctx.user!, team);
  const rows = all(
    `SELECT r.id, r.player_id, r.jersey_number, r.status, r.is_captain, r.joined_at, r.position_id, r.prev_id, r.next_id,
            p.first_name, p.last_name, p.photo_path, p.birth_date, p.height_cm, p.weight_kg, p.phone,
            ps.name AS position_name, ps.abbreviation AS position_abbreviation
       FROM roster_entries r JOIN players p ON p.id = r.player_id JOIN positions ps ON ps.id = r.position_id
      WHERE r.team_id = ? AND r.left_at IS NULL`,
    team.id,
  );
  const order = lineup_ids(team.id);
  const place = (id: number) => (order.includes(id) ? order.indexOf(id) : order.length + id);
  rows.sort((a, b) => place(a.id) - place(b.id));
  return rows.map((row, index) => {
    const { photo_path, birth_date, height_cm, weight_kg, phone, ...open } = row;
    return {
      ...open,
      lineup_position: index + 1,
      photo_url: photo_url(photo_path),
      ...(staff ? { age: age_on(birth_date), height_cm, weight_kg, phone } : {}),
    };
  });
});

route('POST', '/api/teams', ['admin'], (ctx) => {
  const data = parse(ctx.body, team_specs);
  data.division ??= 'mixed';
  team_rules(data, null);
  if (get('SELECT 1 FROM teams WHERE name = ? AND season = ?', data.name, data.season)) {
    throw conflict('A team with this name already exists for the season.', { name: 'This name is used for the season.' });
  }
  const id = insert_row('teams', data);
  audit(ctx.user, 'create', 'team', id, { name: data.name });
  return created(present(team_with_sport(id)!, ctx.user!));
});

route('PUT', '/api/teams/:id', ['admin', 'coach'], (ctx) => {
  const id = Number(ctx.params.id);
  const current = team_with_sport(id);
  if (!current) throw not_found('Team not found.');
  if (!coach_owns_team(ctx.user!, current)) throw forbidden();
  let data;
  if (ctx.user!.role === 'coach') {
    data = parse(ctx.body, team_specs.filter((spec) => ['home_venue', 'description'].includes(spec.key)), true);
  } else {
    data = parse(ctx.body, team_specs, true);
    if (typeof ctx.body.is_active === 'boolean') data.is_active = ctx.body.is_active;
    team_rules(data, current);
    if ('roster_limit' in data && data.roster_limit !== null && data.roster_limit < current.roster_count) {
      throw conflict('Roster Limit is below the current number of players.', { roster_limit: `The roster has ${current.roster_count} players.` });
    }
    if ((data.name || data.season) && get('SELECT 1 FROM teams WHERE name = ? AND season = ? AND id <> ?', data.name ?? current.name, data.season ?? current.season, id)) {
      throw conflict('A team with this name already exists for the season.', { name: 'This name is used for the season.' });
    }
  }
  update_row('teams', id, data);
  audit(ctx.user, 'update', 'team', id, data);
  return present(team_with_sport(id)!, ctx.user!);
});

route('DELETE', '/api/teams/:id', ['admin'], (ctx) => {
  const id = Number(ctx.params.id);
  if (!get('SELECT 1 FROM teams WHERE id = ?', id)) throw not_found('Team not found.');
  if (get('SELECT 1 FROM roster_entries WHERE team_id = ?', id) || get('SELECT 1 FROM applications WHERE team_id = ?', id)) {
    throw conflict('This team has history. Disable it instead.');
  }
  run('DELETE FROM teams WHERE id = ?', id);
  audit(ctx.user, 'delete', 'team', id);
});

route('PUT', '/api/teams/:id/lineup', ['admin', 'coach'], (ctx) => {
  const team = team_with_sport(Number(ctx.params.id));
  if (!team) throw not_found('Team not found.');
  if (!coach_owns_team(ctx.user!, team)) throw forbidden();
  const entry_id = Number(ctx.body.entry_id);
  const after = ctx.body.after_entry_id === null || ctx.body.after_entry_id === undefined ? null : Number(ctx.body.after_entry_id);
  const active = (id: number) => Boolean(get('SELECT 1 FROM roster_entries WHERE id = ? AND team_id = ? AND left_at IS NULL', id, team.id));
  if (!Number.isInteger(entry_id) || !active(entry_id)) throw invalid('Check the highlighted fields.', { entry_id: 'Choose a player on this roster.' });
  if (after !== null && (!Number.isInteger(after) || !active(after))) throw invalid('Check the highlighted fields.', { after_entry_id: 'Choose a player on this roster.' });
  tx(() => lineup_move(team.id, entry_id, after));
  audit(ctx.user, 'lineup_move', 'roster_entry', entry_id, { after_entry_id: after });
  return { order: lineup_ids(team.id) };
});
