import { get, run, all, Row } from './db';
import { User } from './http';

export const audit = (actor: User | null, action: string, entity: string, entity_id: number | null, detail?: Row) => {
  run(
    'INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?,?,?,?,?)',
    actor?.id ?? null,
    action,
    entity,
    entity_id,
    detail ? JSON.stringify(detail) : null,
  );
};

export const age_on = (birth_date: string | null, on: Date = new Date()): number | null => {
  if (!birth_date) return null;
  const birth = new Date(`${birth_date}T00:00:00Z`);
  let age = on.getUTCFullYear() - birth.getUTCFullYear();
  const before = on.getUTCMonth() < birth.getUTCMonth() || (on.getUTCMonth() === birth.getUTCMonth() && on.getUTCDate() < birth.getUTCDate());
  if (before) age -= 1;
  return age;
};

export const paging = (query: URLSearchParams) => {
  const page = Math.max(1, Number(query.get('page')) || 1);
  const page_size = Math.min(100, Math.max(1, Number(query.get('page_size')) || 20));
  return { page, page_size, offset: (page - 1) * page_size };
};

export const like = (value: string | null) => `%${(value ?? '').replace(/[%_\\]/g, (char) => `\\${char}`)}%`;

export const effective_limit = (team: Row) => team.roster_limit ?? team.sport_roster_limit;

export const team_with_sport = (team_id: number) =>
  get(
    `SELECT t.*, s.name AS sport_name, s.roster_limit AS sport_roster_limit, s.jersey_min, s.jersey_max,
            (SELECT COUNT(*) FROM roster_entries r WHERE r.team_id = t.id AND r.left_at IS NULL) AS roster_count
       FROM teams t JOIN sports s ON s.id = t.sport_id WHERE t.id = ?`,
    team_id,
  );

export const coach_owns_team = (user: User, team: Row) => user.role === 'admin' || (user.role === 'coach' && team.coach_id === user.id);

export const active_roster_count = (team_id: number) =>
  Number(get('SELECT COUNT(*) AS n FROM roster_entries WHERE team_id = ? AND left_at IS NULL', team_id)?.n ?? 0);

export const player_id_of = (user: User) => get('SELECT id FROM players WHERE user_id = ?', user.id)?.id as number | undefined;

export const list_ids = (sql: string, ...params: unknown[]) => all(sql, ...params).map((row) => row.id as number);

export const photo_url = (path: string | null) => (path ? `/api/files/players/${path}` : null);
