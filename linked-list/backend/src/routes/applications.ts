import { lineup_append } from '../lineup';
import { all, get, insert_row, now_iso, run, tx, update_row } from '../db';
import { conflict, forbidden, invalid, not_found } from '../errors';
import { created, page_reply, route } from '../http';
import { active_roster_count, age_on, audit, coach_owns_team, effective_limit, paging, player_id_of, team_with_sport } from '../util';
import { parse } from '../validate';
import { eligibility } from './teams';

const SELECT_APPLICATION = `
  SELECT a.*, p.first_name, p.last_name, p.birth_date, p.sex, p.preferred_jersey_number, p.height_cm, p.weight_kg,
         t.name AS team_name, t.season, t.coach_id, s.name AS sport_name, s.id AS sport_id,
         pp.name AS preferred_position_name
    FROM applications a
    JOIN players p ON p.id = a.player_id
    JOIN teams t ON t.id = a.team_id
    JOIN sports s ON s.id = t.sport_id
    LEFT JOIN positions pp ON pp.id = a.preferred_position_id`;

const present = (row: Record<string, any>) => ({ ...row, age: age_on(row.birth_date), player_name: `${row.first_name} ${row.last_name}` });

const load = (id: number) => {
  const row = get(`${SELECT_APPLICATION} WHERE a.id = ?`, id);
  if (!row) throw not_found('Application not found.');
  return row;
};

const same_sport_roster = (player_id: number, sport_id: number) =>
  get(
    `SELECT t.name FROM roster_entries r JOIN teams t ON t.id = r.team_id
      WHERE r.player_id = ? AND r.left_at IS NULL AND t.sport_id = ? LIMIT 1`,
    player_id,
    sport_id,
  );

route('GET', '/api/applications', 'any', (ctx) => {
  const user = ctx.user!;
  if (user.role === 'viewer') throw forbidden();
  const { page, page_size, offset } = paging(ctx.query);
  const where: string[] = [];
  const params: unknown[] = [];
  if (user.role === 'player') {
    where.push('a.player_id = ?');
    params.push(player_id_of(user) ?? 0);
  } else if (user.role === 'coach') {
    where.push('t.coach_id = ?');
    params.push(user.id);
  }
  const status = ctx.query.get('status');
  if (status) {
    where.push('a.status = ?');
    params.push(status);
  }
  const team_id = Number(ctx.query.get('team_id'));
  if (team_id) {
    where.push('a.team_id = ?');
    params.push(team_id);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number(get(`SELECT COUNT(*) AS n FROM applications a JOIN teams t ON t.id = a.team_id ${clause}`, ...params)?.n ?? 0);
  const rows = all(`${SELECT_APPLICATION} ${clause} ORDER BY (a.status = 'pending') DESC, a.created_at DESC LIMIT ? OFFSET ?`, ...params, page_size, offset);
  return page_reply(rows.map(present), { page, page_size, total });
});

route('POST', '/api/applications', ['player'], (ctx) => {
  const player_id = player_id_of(ctx.user!);
  const player = get('SELECT * FROM players WHERE id = ?', player_id ?? 0);
  if (!player) throw not_found('Player profile not found.');
  const data = parse(ctx.body, [
    { key: 'team_id', label: 'Team', type: 'int', required: true, min: 1 },
    { key: 'preferred_position_id', label: 'Preferred Position', type: 'int', min: 1 },
    { key: 'message', label: 'Message', type: 'text', max: 500 },
  ]);
  const team = team_with_sport(data.team_id);
  if (!team || !team.is_active) throw invalid('Check the highlighted fields.', { team_id: 'Choose an active team.' });
  const problem = eligibility(team, player);
  if (problem) throw conflict(problem, { team_id: problem });
  if (data.preferred_position_id && !get('SELECT 1 FROM positions WHERE id = ? AND sport_id = ?', data.preferred_position_id, team.sport_id)) {
    throw invalid('Check the highlighted fields.', { preferred_position_id: 'Position does not belong to this sport.' });
  }
  const current = same_sport_roster(player.id, team.sport_id);
  if (current) throw conflict(`You are already on the ${current.name} roster for this sport.`, { team_id: 'You already have a team for this sport.' });
  if (team.roster_count >= effective_limit(team)) throw conflict('This roster is full.', { team_id: 'This roster is full.' });
  if (get("SELECT 1 FROM applications WHERE player_id = ? AND team_id = ? AND status IN ('pending','approved')", player.id, team.id)) {
    throw conflict('You already have an open application for this team.', { team_id: 'You already applied to this team.' });
  }
  const id = insert_row('applications', { ...data, player_id: player.id });
  audit(ctx.user, 'apply', 'application', id, { team_id: team.id });
  return created(present(load(id)));
});

route('POST', '/api/applications/:id/approve', ['admin', 'coach'], (ctx) => {
  const id = Number(ctx.params.id);
  const result = tx(() => {
    const application = load(id);
    if (!coach_owns_team(ctx.user!, application)) throw forbidden();
    if (application.status !== 'pending') throw conflict('Only pending applications can be approved.');
    const team = team_with_sport(application.team_id)!;
    if (!team.is_active) throw conflict('This team is not active.');
    const data = parse(ctx.body, [
      { key: 'position_id', label: 'Position', type: 'int', required: true, min: 1 },
      { key: 'jersey_number', label: 'Jersey Number', type: 'int', required: true, min: 0, max: 999 },
      { key: 'review_note', label: 'Note', type: 'text', max: 500 },
    ]);
    const player = get('SELECT * FROM players WHERE id = ?', application.player_id)!;
    const problem = eligibility(team, player);
    if (problem) throw conflict(problem);
    if (!get('SELECT 1 FROM positions WHERE id = ? AND sport_id = ?', data.position_id, team.sport_id)) {
      throw invalid('Check the highlighted fields.', { position_id: 'Position does not belong to this sport.' });
    }
    if (data.jersey_number < team.jersey_min || data.jersey_number > team.jersey_max) {
      throw invalid('Check the highlighted fields.', { jersey_number: `Jersey Number must be between ${team.jersey_min} and ${team.jersey_max}.` });
    }
    if (get('SELECT 1 FROM roster_entries WHERE team_id = ? AND jersey_number = ? AND left_at IS NULL', team.id, data.jersey_number)) {
      throw conflict('That jersey number is already taken on this team.', { jersey_number: 'That jersey number is taken.' });
    }
    if (active_roster_count(team.id) >= effective_limit(team)) throw conflict('The roster is full. Release a player or raise the limit first.');
    const other = same_sport_roster(player.id, team.sport_id);
    if (other) throw conflict(`This player is already on the ${other.name} roster for this sport.`);
    const entry_id = insert_row('roster_entries', {
      player_id: player.id,
      team_id: team.id,
      application_id: id,
      position_id: data.position_id,
      jersey_number: data.jersey_number,
    });
    lineup_append(team.id, entry_id);
    update_row('applications', id, { status: 'approved', reviewed_by: ctx.user!.id, reviewed_at: now_iso(), review_note: data.review_note });
    audit(ctx.user, 'approve', 'application', id, { roster_entry_id: entry_id, position_id: data.position_id, jersey_number: data.jersey_number });
    return { entry_id };
  });
  return { ...present(load(id)), roster_entry_id: result.entry_id };
});

route('POST', '/api/applications/:id/reject', ['admin', 'coach'], (ctx) => {
  const id = Number(ctx.params.id);
  const application = load(id);
  if (!coach_owns_team(ctx.user!, application)) throw forbidden();
  if (application.status !== 'pending') throw conflict('Only pending applications can be rejected.');
  const data = parse(ctx.body, [{ key: 'review_note', label: 'Reason', type: 'text', required: true, max: 500 }]);
  update_row('applications', id, { status: 'rejected', reviewed_by: ctx.user!.id, reviewed_at: now_iso(), review_note: data.review_note });
  audit(ctx.user, 'reject', 'application', id, { reason: data.review_note });
  return present(load(id));
});

route('POST', '/api/applications/:id/withdraw', ['player'], (ctx) => {
  const id = Number(ctx.params.id);
  const application = load(id);
  if (application.player_id !== player_id_of(ctx.user!)) throw forbidden();
  if (application.status !== 'pending') throw conflict('Only pending applications can be withdrawn.');
  update_row('applications', id, { status: 'withdrawn' });
  audit(ctx.user, 'withdraw', 'application', id);
  return present(load(id));
});
