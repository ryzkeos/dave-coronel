import type { Db } from '../db/connection.js';
import { add_days, today_string } from '../utils/time.js';
import { raise_alert } from './alerts.js';
import { aggregate, clusters, hotspots } from './analysis.js';
import { build_network } from './network.js';
import { sync_person_status } from './status.js';

const full_name = (db: Db, person_id: number) => {
  const row = db.prepare('SELECT first_name, last_name FROM person WHERE id = ?').get(person_id) as
    | { first_name: string; last_name: string }
    | undefined;
  return row ? `${row.first_name} ${row.last_name}` : 'Unknown';
};

export function run_jobs(db: Db): void {
  const today = today_string();
  const tomorrow = add_days(today, 1);

  const ended = db
    .prepare(`SELECT id, person_id FROM quarantine WHERE status = 'active' AND end_date < ?`)
    .all(today) as { id: number; person_id: number }[];
  for (const row of ended) {
    db.prepare(`UPDATE quarantine SET status = 'completed' WHERE id = ?`).run(row.id);
    sync_person_status(db, row.person_id);
  }

  const ending = db
    .prepare(`SELECT id, person_id, end_date FROM quarantine WHERE status = 'active' AND end_date BETWEEN ? AND ?`)
    .all(today, tomorrow) as { id: number; person_id: number; end_date: string }[];
  for (const row of ending) {
    raise_alert(db, {
      type: 'quarantine_ending',
      body: `${full_name(db, row.person_id)} completes quarantine on ${row.end_date}. Confirm release.`,
      person_id: row.person_id,
      dedupe_key: `ending:${row.id}`,
    });
  }

  const active = db
    .prepare(
      `SELECT q.id, q.person_id, q.start_date,
        (SELECT MAX(substr(checked_at, 1, 10)) FROM checkin c WHERE c.quarantine_id = q.id) AS last_check
       FROM quarantine q WHERE q.status = 'active'`,
    )
    .all() as { id: number; person_id: number; start_date: string; last_check: string | null }[];
  const yesterday = add_days(today, -1);
  for (const row of active) {
    if (row.start_date > yesterday) continue;
    if (!row.last_check || row.last_check < yesterday) {
      raise_alert(db, {
        type: 'missed_checkin',
        body: `${full_name(db, row.person_id)} has no daily check-in since ${row.last_check ?? row.start_date}.`,
        person_id: row.person_id,
        dedupe_key: `missed:${row.id}:${today}`,
      });
    }
  }

  const has_disease = db.prepare('SELECT 1 FROM disease LIMIT 1').get();
  if (!has_disease) return;
  const net = build_network(db);
  const place_name = (id: number) => net.places.get(id)?.name ?? 'Unknown place';
  for (const spot of hotspots(net)) {
    if (spot.infectious_visitors >= 3) {
      raise_alert(db, {
        type: 'hotspot',
        body: `${place_name(spot.place_id)} had ${spot.infectious_visitors} infectious visitors and ${spot.exposed_people} exposed people.`,
        place_id: spot.place_id,
        dedupe_key: `hotspot:${spot.place_id}:${spot.infectious_visitors}`,
      });
    }
  }
  const graph = aggregate(net);
  for (const cluster of clusters(net, graph, 0.1)) {
    if (cluster.cases >= 4) {
      raise_alert(db, {
        type: 'cluster',
        body: `Cluster of ${cluster.cases} cases among ${cluster.size} linked people${cluster.top_place_id ? ` around ${place_name(cluster.top_place_id)}` : ''}.`,
        dedupe_key: `cluster:${cluster.members[0]}:${cluster.cases}`,
      });
    }
  }
}
