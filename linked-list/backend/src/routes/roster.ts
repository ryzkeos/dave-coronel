import { get, now_iso, run, tx, update_row } from '../db';
import { conflict, forbidden, invalid, not_found } from '../errors';
import { route } from '../http';
import { lineup_unlink } from '../lineup';
import { audit, coach_owns_team, team_with_sport } from '../util';
import { parse } from '../validate';

const load = (id: number) => {
  const entry = get(
    `SELECT r.*, p.first_name, p.last_name, ps.name AS position_name
       FROM roster_entries r JOIN players p ON p.id = r.player_id JOIN positions ps ON ps.id = r.position_id WHERE r.id = ?`,
    id,
  );
  if (!entry) throw not_found('Roster entry not found.');
  return entry;
};

const guard = (user: any, entry: Record<string, any>) => {
  const team = team_with_sport(entry.team_id)!;
  if (!coach_owns_team(user, team)) throw forbidden();
  return team;
};

route('PUT', '/api/roster/:id', ['admin', 'coach'], (ctx) => {
  const id = Number(ctx.params.id);
  const entry = load(id);
  const team = guard(ctx.user, entry);
  if (entry.left_at) throw conflict('This player has left the roster.');
  const data = parse(
    ctx.body,
    [
      { key: 'position_id', label: 'Position', type: 'int', required: true, min: 1 },
      { key: 'jersey_number', label: 'Jersey Number', type: 'int', required: true, min: 0, max: 999 },
      { key: 'status', label: 'Status', type: 'enum', required: true, values: ['active', 'injured', 'suspended', 'inactive'] },
    ],
    true,
  );
  if (data.position_id && !get('SELECT 1 FROM positions WHERE id = ? AND sport_id = ?', data.position_id, team.sport_id)) {
    throw invalid('Check the highlighted fields.', { position_id: 'Position does not belong to this sport.' });
  }
  if (data.jersey_number !== undefined) {
    if (data.jersey_number < team.jersey_min || data.jersey_number > team.jersey_max) {
      throw invalid('Check the highlighted fields.', { jersey_number: `Jersey Number must be between ${team.jersey_min} and ${team.jersey_max}.` });
    }
    if (get('SELECT 1 FROM roster_entries WHERE team_id = ? AND jersey_number = ? AND left_at IS NULL AND id <> ?', team.id, data.jersey_number, id)) {
      throw conflict('That jersey number is already taken on this team.', { jersey_number: 'That jersey number is taken.' });
    }
  }
  tx(() => {
    if (typeof ctx.body.is_captain === 'boolean') {
      if (ctx.body.is_captain) run('UPDATE roster_entries SET is_captain = 0 WHERE team_id = ? AND left_at IS NULL', team.id);
      data.is_captain = ctx.body.is_captain;
    }
    update_row('roster_entries', id, data);
  });
  audit(ctx.user, 'update', 'roster_entry', id, data);
  return load(id);
});

route('POST', '/api/roster/:id/release', ['admin', 'coach'], (ctx) => {
  const id = Number(ctx.params.id);
  const entry = load(id);
  guard(ctx.user, entry);
  if (entry.left_at) throw conflict('This player has already left the roster.');
  const data = parse(ctx.body, [{ key: 'left_reason', label: 'Reason', type: 'text', required: true, max: 300 }]);
  tx(() => {
    lineup_unlink(id);
    update_row('roster_entries', id, { left_at: now_iso(), left_reason: data.left_reason, is_captain: false, status: 'inactive' });
    if (entry.application_id) update_row('applications', entry.application_id, { status: 'released' });
  });
  audit(ctx.user, 'release', 'roster_entry', id, { reason: data.left_reason });
  return load(id);
});
