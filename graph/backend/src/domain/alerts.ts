import type { Db } from '../db/connection.js';
import type { ALERT_TYPES } from './constants.js';

export interface NewAlert {
  type: (typeof ALERT_TYPES)[number];
  body: string;
  person_id?: number | null;
  case_id?: number | null;
  place_id?: number | null;
  dedupe_key?: string;
}

export function raise_alert(db: Db, alert: NewAlert): boolean {
  const result = db
    .prepare(
      `INSERT OR IGNORE INTO alert (type, body, person_id, case_id, place_id, dedupe_key) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(alert.type, alert.body, alert.person_id ?? null, alert.case_id ?? null, alert.place_id ?? null, alert.dedupe_key ?? null);
  return result.changes > 0;
}
