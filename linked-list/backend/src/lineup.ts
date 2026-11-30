import { all, get, run, tx } from './db';

export const lineup_ids = (team_id: number): number[] => {
  const team = get('SELECT lineup_head_id FROM teams WHERE id = ?', team_id);
  const ids: number[] = [];
  const seen = new Set<number>();
  let current: number | null = team?.lineup_head_id ?? null;
  while (current !== null && !seen.has(current)) {
    seen.add(current);
    ids.push(current);
    current = get('SELECT next_id FROM roster_entries WHERE id = ?', current)?.next_id ?? null;
  }
  return ids;
};

export const lineup_append = (team_id: number, entry_id: number) => {
  const tail = get('SELECT lineup_tail_id FROM teams WHERE id = ?', team_id)?.lineup_tail_id ?? null;
  run('UPDATE roster_entries SET prev_id = ?, next_id = NULL WHERE id = ?', tail, entry_id);
  if (tail === null) run('UPDATE teams SET lineup_head_id = ?, lineup_tail_id = ? WHERE id = ?', entry_id, entry_id, team_id);
  else {
    run('UPDATE roster_entries SET next_id = ? WHERE id = ?', entry_id, tail);
    run('UPDATE teams SET lineup_tail_id = ? WHERE id = ?', entry_id, team_id);
  }
};

export const lineup_unlink = (entry_id: number) => {
  const node = get('SELECT team_id, prev_id, next_id FROM roster_entries WHERE id = ?', entry_id);
  if (!node) return;
  if (node.prev_id !== null) run('UPDATE roster_entries SET next_id = ? WHERE id = ?', node.next_id, node.prev_id);
  else run('UPDATE teams SET lineup_head_id = ? WHERE id = ?', node.next_id, node.team_id);
  if (node.next_id !== null) run('UPDATE roster_entries SET prev_id = ? WHERE id = ?', node.prev_id, node.next_id);
  else run('UPDATE teams SET lineup_tail_id = ? WHERE id = ?', node.prev_id, node.team_id);
  run('UPDATE roster_entries SET prev_id = NULL, next_id = NULL WHERE id = ?', entry_id);
};

export const lineup_move = (team_id: number, entry_id: number, after_id: number | null) => {
  if (after_id === entry_id) return;
  lineup_unlink(entry_id);
  if (after_id === null) {
    const head = get('SELECT lineup_head_id FROM teams WHERE id = ?', team_id)?.lineup_head_id ?? null;
    run('UPDATE roster_entries SET prev_id = NULL, next_id = ? WHERE id = ?', head, entry_id);
    if (head !== null) run('UPDATE roster_entries SET prev_id = ? WHERE id = ?', entry_id, head);
    else run('UPDATE teams SET lineup_tail_id = ? WHERE id = ?', entry_id, team_id);
    run('UPDATE teams SET lineup_head_id = ? WHERE id = ?', entry_id, team_id);
    return;
  }
  const next = get('SELECT next_id FROM roster_entries WHERE id = ?', after_id)?.next_id ?? null;
  run('UPDATE roster_entries SET prev_id = ?, next_id = ? WHERE id = ?', after_id, next, entry_id);
  run('UPDATE roster_entries SET next_id = ? WHERE id = ?', entry_id, after_id);
  if (next !== null) run('UPDATE roster_entries SET prev_id = ? WHERE id = ?', entry_id, next);
  else run('UPDATE teams SET lineup_tail_id = ? WHERE id = ?', entry_id, team_id);
};

export const ensure_lineups = () => {
  tx(() => {
    for (const team of all('SELECT id FROM teams')) {
      const linked = new Set(lineup_ids(team.id));
      const missing = all('SELECT id FROM roster_entries WHERE team_id = ? AND left_at IS NULL ORDER BY joined_at, id', team.id).filter((row) => !linked.has(row.id));
      for (const row of missing) lineup_append(team.id, row.id);
    }
  });
};
