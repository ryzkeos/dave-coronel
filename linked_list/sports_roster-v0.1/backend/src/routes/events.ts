import { all, get, insert_row, run, tx, update_row } from '../db';
import { conflict, forbidden, invalid, not_found } from '../errors';
import { created, page_reply, route } from '../http';
import { audit, coach_owns_team, paging, player_id_of, team_with_sport } from '../util';
import { parse, Spec } from '../validate';

const TYPES = ['practice', 'game', 'tryout', 'meeting', 'other'];

const event_specs: Spec[] = [
  { key: 'team_id', label: 'Team', type: 'int', required: true, min: 1 },
  { key: 'type', label: 'Type', type: 'enum', required: true, values: TYPES },
  { key: 'title', label: 'Title', type: 'text', required: true, max: 120 },
  { key: 'description', label: 'Description', type: 'text', max: 1000 },
  { key: 'location', label: 'Location', type: 'text', max: 160 },
  { key: 'opponent', label: 'Opponent', type: 'text', max: 100 },
  { key: 'home_away', label: 'Home Or Away', type: 'enum', values: ['home', 'away', 'neutral'] },
  { key: 'start_at', label: 'Start', type: 'datetime', required: true },
  { key: 'end_at', label: 'End', type: 'datetime', required: true },
  { key: 'status', label: 'Status', type: 'enum', values: ['scheduled', 'cancelled', 'completed'] },
  { key: 'score_for', label: 'Score For', type: 'int', min: 0, max: 999 },
  { key: 'score_against', label: 'Score Against', type: 'int', min: 0, max: 999 },
];

const event_rules = (merged: Record<string, any>) => {
  const fields: Record<string, string> = {};
  if (merged.start_at && merged.end_at && merged.end_at <= merged.start_at) fields.end_at = 'End must be after Start.';
  if (merged.type !== 'game') {
    if (merged.opponent) fields.opponent = 'Opponent is only for games.';
  } else if (!merged.opponent) fields.opponent = 'Opponent is required for games.';
  if ((merged.score_for !== null && merged.score_for !== undefined) !== (merged.score_against !== null && merged.score_against !== undefined)) {
    fields.score_against = 'Enter both scores or leave both empty.';
  }
  if (merged.type !== 'game' && merged.score_for !== null && merged.score_for !== undefined) fields.score_for = 'Scores are only for games.';
  if (merged.score_for !== null && merged.score_for !== undefined && merged.status !== 'completed') fields.status = 'Set the status to completed to record a score.';
  if (Object.keys(fields).length) throw invalid('Check the highlighted fields.', fields);
};

const SELECT_EVENT = `
  SELECT e.*, t.name AS team_name, t.coach_id, s.name AS sport_name
    FROM events e JOIN teams t ON t.id = e.team_id JOIN sports s ON s.id = t.sport_id`;

const load = (id: number) => {
  const event = get(`${SELECT_EVENT} WHERE e.id = ?`, id);
  if (!event) throw not_found('Event not found.');
  return event;
};

const my_rsvp = (event_id: number, player_id: number | undefined) =>
  player_id ? (get('SELECT rsvp FROM event_attendance WHERE event_id = ? AND player_id = ?', event_id, player_id)?.rsvp ?? null) : null;

route('GET', '/api/events', 'any', (ctx) => {
  const user = ctx.user!;
  const { page, page_size, offset } = paging(ctx.query);
  const where: string[] = [];
  const params: unknown[] = [];
  const player_id = player_id_of(user);
  if (user.role === 'player') {
    where.push(
      `(e.team_id IN (SELECT team_id FROM roster_entries WHERE player_id = ? AND left_at IS NULL)
     OR e.team_id IN (SELECT team_id FROM applications WHERE player_id = ? AND status = 'pending'))`,
    );
    params.push(player_id ?? 0, player_id ?? 0);
  }
  const team_id = Number(ctx.query.get('team_id'));
  if (team_id) {
    where.push('e.team_id = ?');
    params.push(team_id);
  }
  const type = ctx.query.get('type');
  if (type) {
    where.push('e.type = ?');
    params.push(type);
  }
  const when = ctx.query.get('when');
  const now = new Date().toISOString();
  if (when === 'upcoming') {
    where.push('e.end_at >= ?');
    params.push(now);
  } else if (when === 'past') {
    where.push('e.end_at < ?');
    params.push(now);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number(get(`SELECT COUNT(*) AS n FROM events e ${clause}`, ...params)?.n ?? 0);
  const order = when === 'past' ? 'DESC' : 'ASC';
  const rows = all(`${SELECT_EVENT} ${clause} ORDER BY e.start_at ${order} LIMIT ? OFFSET ?`, ...params, page_size, offset).map((event) => ({
    ...event,
    my_rsvp: my_rsvp(event.id, player_id),
    can_rsvp: Boolean(player_id && get('SELECT 1 FROM roster_entries WHERE player_id = ? AND team_id = ? AND left_at IS NULL', player_id, event.team_id)),
    can_manage: user.role === 'admin' || (user.role === 'coach' && event.coach_id === user.id),
  }));
  return page_reply(rows, { page, page_size, total });
});

route('GET', '/api/events/:id', 'any', (ctx) => {
  const event = load(Number(ctx.params.id));
  const user = ctx.user!;
  const player_id = player_id_of(user);
  if (user.role === 'player') {
    const linked = get(
      `SELECT 1 FROM roster_entries WHERE player_id = ? AND team_id = ? AND left_at IS NULL
       UNION SELECT 1 FROM applications WHERE player_id = ? AND team_id = ? AND status = 'pending'`,
      player_id ?? 0,
      event.team_id,
      player_id ?? 0,
      event.team_id,
    );
    if (!linked) throw forbidden();
  }
  const can_rsvp = Boolean(player_id && get('SELECT 1 FROM roster_entries WHERE player_id = ? AND team_id = ? AND left_at IS NULL', player_id, event.team_id));
  return { ...event, my_rsvp: my_rsvp(event.id, player_id), can_rsvp, can_manage: coach_owns_team(user, event) };
});

route('POST', '/api/events', ['admin', 'coach'], (ctx) => {
  const data = parse(ctx.body, event_specs);
  const team = team_with_sport(data.team_id);
  if (!team) throw invalid('Check the highlighted fields.', { team_id: 'Choose a valid team.' });
  if (!coach_owns_team(ctx.user!, team)) throw forbidden();
  data.status ??= 'scheduled';
  event_rules(data);
  const id = insert_row('events', { ...data, created_by: ctx.user!.id });
  audit(ctx.user, 'create', 'event', id, { title: data.title });
  return created(load(id));
});

route('PUT', '/api/events/:id', ['admin', 'coach'], (ctx) => {
  const id = Number(ctx.params.id);
  const current = load(id);
  if (!coach_owns_team(ctx.user!, current)) throw forbidden();
  const data = parse(ctx.body, event_specs.filter((spec) => spec.key !== 'team_id'), true);
  event_rules({ ...current, ...data });
  update_row('events', id, data);
  audit(ctx.user, 'update', 'event', id, data);
  return load(id);
});

route('DELETE', '/api/events/:id', ['admin', 'coach'], (ctx) => {
  const id = Number(ctx.params.id);
  const current = load(id);
  if (!coach_owns_team(ctx.user!, current)) throw forbidden();
  run('DELETE FROM events WHERE id = ?', id);
  audit(ctx.user, 'delete', 'event', id, { title: current.title });
});

route('GET', '/api/events/:id/attendance', ['admin', 'coach'], (ctx) => {
  const event = load(Number(ctx.params.id));
  if (!coach_owns_team(ctx.user!, event)) throw forbidden();
  return all(
    `SELECT r.player_id, r.jersey_number, p.first_name, p.last_name, ps.abbreviation AS position_abbreviation,
            a.rsvp, a.attendance, a.note
       FROM roster_entries r JOIN players p ON p.id = r.player_id JOIN positions ps ON ps.id = r.position_id
       LEFT JOIN event_attendance a ON a.player_id = r.player_id AND a.event_id = ?
      WHERE r.team_id = ? AND r.left_at IS NULL ORDER BY r.jersey_number`,
    event.id,
    event.team_id,
  );
});

const upsert_attendance = (event_id: number, player_id: number, data: Record<string, any>) => {
  const existing = get('SELECT id FROM event_attendance WHERE event_id = ? AND player_id = ?', event_id, player_id);
  if (existing) update_row('event_attendance', existing.id, data);
  else insert_row('event_attendance', { event_id, player_id, ...data });
};

route('PUT', '/api/events/:id/attendance', ['admin', 'coach'], (ctx) => {
  const event = load(Number(ctx.params.id));
  if (!coach_owns_team(ctx.user!, event)) throw forbidden();
  if (!Array.isArray(ctx.body.entries) || ctx.body.entries.length > 200) throw invalid('Send a list of entries.');
  const rows = ctx.body.entries.map((entry: any) => {
    const parsed = parse(entry ?? {}, [
      { key: 'player_id', label: 'Player', type: 'int', required: true, min: 1 },
      { key: 'attendance', label: 'Attendance', type: 'enum', values: ['present', 'absent', 'late', 'excused'] },
      { key: 'note', label: 'Note', type: 'text', max: 200 },
    ]);
    if (!get('SELECT 1 FROM roster_entries WHERE player_id = ? AND team_id = ? AND left_at IS NULL', parsed.player_id, event.team_id)) {
      throw conflict('A player is not on this team roster.');
    }
    return parsed;
  });
  tx(() => {
    for (const row of rows) upsert_attendance(event.id, row.player_id, { attendance: row.attendance, note: row.note });
  });
  audit(ctx.user, 'attendance', 'event', event.id, { count: rows.length });
  return { saved: rows.length };
});

route('PUT', '/api/events/:id/rsvp', ['player'], (ctx) => {
  const event = load(Number(ctx.params.id));
  const player_id = player_id_of(ctx.user!);
  if (!player_id || !get('SELECT 1 FROM roster_entries WHERE player_id = ? AND team_id = ? AND left_at IS NULL', player_id, event.team_id)) throw forbidden();
  if (event.status === 'cancelled' || event.end_at < new Date().toISOString()) throw conflict('This event is closed for replies.');
  const data = parse(ctx.body, [{ key: 'rsvp', label: 'Reply', type: 'enum', required: true, values: ['going', 'not_going', 'maybe'] }]);
  upsert_attendance(event.id, player_id, { rsvp: data.rsvp });
  return { rsvp: data.rsvp };
});
