import { all, get } from '../db';
import { page_reply, route } from '../http';
import { paging, player_id_of } from '../util';

route('GET', '/api/health', 'public', () => ({ status: 'ok' }));

route('GET', '/api/dashboard', 'any', (ctx) => {
  const user = ctx.user!;
  const count = (sql: string, ...params: unknown[]) => Number(get(sql, ...params)?.n ?? 0);
  const now = new Date().toISOString();
  if (user.role === 'admin' || user.role === 'coach') {
    const scope = user.role === 'coach' ? 'AND t.coach_id = ?' : '';
    const extra = user.role === 'coach' ? [user.id] : [];
    return {
      scope: user.role,
      teams: count(`SELECT COUNT(*) AS n FROM teams t WHERE t.is_active = 1 ${scope}`, ...extra),
      rostered_players: count(`SELECT COUNT(*) AS n FROM roster_entries r JOIN teams t ON t.id = r.team_id WHERE r.left_at IS NULL ${scope}`, ...extra),
      pending_applications: count(`SELECT COUNT(*) AS n FROM applications a JOIN teams t ON t.id = a.team_id WHERE a.status = 'pending' ${scope}`, ...extra),
      upcoming_events: count(`SELECT COUNT(*) AS n FROM events e JOIN teams t ON t.id = e.team_id WHERE e.end_at >= ? AND e.status = 'scheduled' ${scope}`, now, ...extra),
      total_players: user.role === 'admin' ? count('SELECT COUNT(*) AS n FROM players') : null,
      open_slots: all(
        `SELECT t.id, t.name, t.season, COALESCE(t.roster_limit, s.roster_limit) AS roster_limit,
                (SELECT COUNT(*) FROM roster_entries r WHERE r.team_id = t.id AND r.left_at IS NULL) AS roster_count
           FROM teams t JOIN sports s ON s.id = t.sport_id WHERE t.is_active = 1 ${scope} ORDER BY t.name`,
        ...extra,
      ),
    };
  }
  if (user.role === 'player') {
    const player_id = player_id_of(user) ?? 0;
    return {
      scope: 'player',
      active_teams: all(
        `SELECT r.id, r.jersey_number, t.id AS team_id, t.name AS team_name, ps.name AS position_name
           FROM roster_entries r JOIN teams t ON t.id = r.team_id JOIN positions ps ON ps.id = r.position_id
          WHERE r.player_id = ? AND r.left_at IS NULL`,
        player_id,
      ),
      pending_applications: count("SELECT COUNT(*) AS n FROM applications WHERE player_id = ? AND status = 'pending'", player_id),
      upcoming_events: count(
        `SELECT COUNT(*) AS n FROM events e WHERE e.end_at >= ? AND e.status = 'scheduled'
          AND e.team_id IN (SELECT team_id FROM roster_entries WHERE player_id = ? AND left_at IS NULL)`,
        now,
        player_id,
      ),
    };
  }
  return {
    scope: 'viewer',
    teams: count('SELECT COUNT(*) AS n FROM teams WHERE is_active = 1'),
    rostered_players: count('SELECT COUNT(*) AS n FROM roster_entries WHERE left_at IS NULL'),
    upcoming_events: count("SELECT COUNT(*) AS n FROM events WHERE end_at >= ? AND status = 'scheduled'", now),
  };
});

route('GET', '/api/audit', ['admin'], (ctx) => {
  const { page, page_size, offset } = paging(ctx.query);
  const where: string[] = [];
  const params: unknown[] = [];
  const entity = ctx.query.get('entity');
  if (entity) {
    where.push('a.entity = ?');
    params.push(entity);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number(get(`SELECT COUNT(*) AS n FROM audit_log a ${clause}`, ...params)?.n ?? 0);
  const rows = all(
    `SELECT a.id, a.action, a.entity, a.entity_id, a.detail, a.created_at, u.display_name AS actor_name
       FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ${clause} ORDER BY a.id DESC LIMIT ? OFFSET ?`,
    ...params,
    page_size,
    offset,
  );
  return page_reply(rows, { page, page_size, total });
});
