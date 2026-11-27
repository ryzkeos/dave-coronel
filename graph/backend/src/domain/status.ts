import type { Db } from '../db/connection.js';
import type { PersonStatus } from './constants.js';

export function sync_person_status(db: Db, person_id: number): PersonStatus | null {
  const exists = db.prepare('SELECT id FROM person WHERE id = ?').get(person_id);
  if (!exists) return null;
  const case_statuses = (
    db.prepare(`SELECT status FROM case_record WHERE person_id = ? AND status <> 'ruled_out'`).all(person_id) as { status: string }[]
  ).map((row) => row.status);
  const active_quarantine = db
    .prepare(`SELECT 1 FROM quarantine WHERE person_id = ? AND status = 'active' AND kind = 'quarantine'`)
    .get(person_id);

  let status: PersonStatus = 'healthy';
  if (case_statuses.includes('deceased')) status = 'deceased';
  else if (case_statuses.includes('confirmed')) status = 'confirmed';
  else if (case_statuses.some((item) => item === 'probable' || item === 'suspected')) status = 'suspected';
  else if (case_statuses.includes('recovered')) status = 'recovered';
  else if (active_quarantine) status = 'exposed';

  db.prepare('UPDATE person SET status = ? WHERE id = ?').run(status, person_id);
  return status;
}

export function sync_all_statuses(db: Db): void {
  const ids = db.prepare('SELECT id FROM person').all() as { id: number }[];
  for (const row of ids) sync_person_status(db, row.id);
}
