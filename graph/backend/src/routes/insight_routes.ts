import { Router, type RequestHandler } from 'express';
import { active_area, area_summaries } from './map_routes.js';
import { db } from '../db/connection.js';
import { require_staff } from '../auth/middleware.js';
import {
  ALERT_TYPES,
  BARANGAYS,
  CASE_STATUSES,
  CHECKIN_STATUSES,
  DETECTIONS,
  DISTANCES,
  MASKS,
  PERSON_STATUSES,
  PLACE_TYPES,
  QUARANTINE_KINDS,
  QUARANTINE_LOCATIONS,
  QUARANTINE_STATUSES,
  SETTINGS,
  SEVERITIES,
  SEXES,
  TASK_KINDS,
  TASK_STATUSES,
  TEST_RESULTS,
  TEST_TYPES,
  TRANSMISSION_MODES,
  VENTILATION,
} from '../domain/constants.js';
import { aggregate, centrality, clusters, hotspots, transmission_tree } from '../domain/analysis.js';
import { epi_summary } from '../domain/epi.js';
import { build_network } from '../domain/network.js';
import { infer_source } from '../domain/source.js';
import { not_found } from '../utils/app_error.js';
import { add_days, today_string } from '../utils/time.js';
import { parse_id } from '../utils/validate.js';
import { person_card } from './graph_routes.js';

export const insight_router = Router();

const count = (sql: string, ...params: unknown[]) => (db.prepare(sql).get(...(params as never[])) as { count: number }).count;

function active_area_summary() {
  const area = active_area();
  return area ? area_summaries().find((item) => item.id === area.id) ?? null : null;
}

function meta_barangays(): string[] {
  const area = active_area_summary();
  const used = [
    ...(db.prepare('SELECT DISTINCT barangay FROM place').all() as { barangay: string }[]),
    ...(db.prepare('SELECT DISTINCT barangay FROM person').all() as { barangay: string }[]),
  ].map((row) => row.barangay);
  const base = area && area.barangays.length > 0 ? area.barangays : BARANGAYS;
  return [...new Set([...base, ...used])].sort((a, b) => a.localeCompare(b));
}

insight_router.get('/meta', ((_req, res) => {
  res.json({
    barangays: meta_barangays(),
    area: active_area_summary(),
    person_statuses: PERSON_STATUSES,
    sexes: SEXES,
    place_types: PLACE_TYPES,
    ventilation: VENTILATION,
    distances: DISTANCES,
    masks: MASKS,
    settings: SETTINGS,
    case_statuses: CASE_STATUSES,
    severities: SEVERITIES,
    detections: DETECTIONS,
    test_types: TEST_TYPES,
    test_results: TEST_RESULTS,
    quarantine_kinds: QUARANTINE_KINDS,
    quarantine_locations: QUARANTINE_LOCATIONS,
    quarantine_statuses: QUARANTINE_STATUSES,
    checkin_statuses: CHECKIN_STATUSES,
    task_kinds: TASK_KINDS,
    task_statuses: TASK_STATUSES,
    alert_types: ALERT_TYPES,
    transmission_modes: TRANSMISSION_MODES,
    diseases: db.prepare('SELECT id, name, code FROM disease ORDER BY name').all(),
    staff: db.prepare(`SELECT id, name, role FROM "user" WHERE role <> 'viewer' ORDER BY name`).all(),
  });
}) as RequestHandler);

insight_router.get('/dashboard', ((req, res) => {
  const disease_id = Number(req.query.disease_id);
  const net = build_network(db, Number.isInteger(disease_id) && disease_id > 0 ? disease_id : undefined);
  const epi = epi_summary(db, net.disease, 45);
  const today = today_string();

  const status_counts = db.prepare('SELECT status, COUNT(*) AS count FROM person GROUP BY status').all() as { status: string; count: number }[];
  const graph = aggregate(net);
  const scores = centrality(graph, 0.05);
  const tree = transmission_tree(net);
  const cluster_list = clusters(net, graph, 0.1);

  const ending = db
    .prepare(
      `SELECT q.id, q.person_id, q.end_date, q.kind, p.first_name || ' ' || p.last_name AS person_name, p.barangay
       FROM quarantine q JOIN person p ON p.id = q.person_id
       WHERE q.status = 'active' AND q.end_date <= ? ORDER BY q.end_date LIMIT 6`,
    )
    .all(add_days(today, 3));
  const tasks = db
    .prepare(
      `SELECT t.id, t.title, t.kind, t.due_date, t.person_id, p.first_name || ' ' || p.last_name AS person_name
       FROM task t JOIN person p ON p.id = t.person_id WHERE t.status = 'open' ORDER BY t.due_date LIMIT 6`,
    )
    .all();
  const alerts = db.prepare('SELECT * FROM alert WHERE acknowledged_at IS NULL ORDER BY created_at DESC LIMIT 6').all();

  res.json({
    disease: net.disease,
    epi,
    totals: {
      people: net.persons.size,
      places: net.places.size,
      households: count('SELECT COUNT(*) AS count FROM household'),
      contacts: count('SELECT COUNT(*) AS count FROM contact'),
      visits: count('SELECT COUNT(*) AS count FROM visit'),
      active_quarantine: count(`SELECT COUNT(*) AS count FROM quarantine WHERE status = 'active'`),
      open_tasks: count(`SELECT COUNT(*) AS count FROM task WHERE status = 'open'`),
      open_alerts: count('SELECT COUNT(*) AS count FROM alert WHERE acknowledged_at IS NULL'),
      overdue_tasks: count(`SELECT COUNT(*) AS count FROM task WHERE status = 'open' AND due_date < ?`, today),
      tests_pending: count(`SELECT COUNT(*) AS count FROM lab_test WHERE result = 'pending'`),
      positivity: (() => {
        const week = add_days(today, -7);
        const total = count(`SELECT COUNT(*) AS count FROM lab_test WHERE result IN ('positive', 'negative') AND substr(taken_at, 1, 10) >= ?`, week);
        const positive = count(`SELECT COUNT(*) AS count FROM lab_test WHERE result = 'positive' AND substr(taken_at, 1, 10) >= ?`, week);
        return total ? positive / total : null;
      })(),
    },
    status_counts,
    network: {
      clusters: cluster_list.length,
      superspreaders: tree.superspreaders.length,
      r_effective: tree.r_effective,
      key_connectors: scores.filter((row) => row.is_articulation && row.degree >= 3).length,
    },
    hotspots: hotspots(net)
      .slice(0, 5)
      .map((spot) => ({ ...spot, place: net.places.get(spot.place_id) ?? null, first_at: null, last_at: null })),
    quarantine_ending: ending,
    tasks,
    alerts,
  });
}) as RequestHandler);

insight_router.get('/people/:id/profile', ((req, res) => {
  const id = parse_id(req.params.id);
  const net = build_network(db);
  const person = net.persons.get(id);
  if (!person) throw not_found('person not found');

  const household = person.household_id ? db.prepare('SELECT * FROM household WHERE id = ?').get(person.household_id) : null;
  const members = person.household_id ? (net.households.get(person.household_id) ?? []).filter((member) => member !== id).map((member) => person_card(net, member)) : [];
  const cases = db
    .prepare(`SELECT cr.*, d.name AS disease_name FROM case_record cr JOIN disease d ON d.id = cr.disease_id WHERE cr.person_id = ? ORDER BY reported_date DESC`)
    .all(id);
  const tests = db.prepare(`SELECT t.*, d.name AS disease_name FROM lab_test t JOIN disease d ON d.id = t.disease_id WHERE t.person_id = ? ORDER BY taken_at DESC`).all(id);
  const quarantines = db.prepare('SELECT * FROM quarantine WHERE person_id = ? ORDER BY start_date DESC').all(id);
  const visits = db
    .prepare(`SELECT v.*, pl.name AS place_name, pl.type AS place_type FROM visit v JOIN place pl ON pl.id = v.place_id WHERE v.person_id = ? ORDER BY arrived_at DESC LIMIT 30`)
    .all(id);
  const contacts = db
    .prepare(
      `SELECT c.*, CASE WHEN c.person_a_id = ? THEN c.person_b_id ELSE c.person_a_id END AS other_id,
         CASE WHEN c.person_a_id = ? THEN b.first_name || ' ' || b.last_name ELSE a.first_name || ' ' || a.last_name END AS other_name
       FROM contact c JOIN person a ON a.id = c.person_a_id JOIN person b ON b.id = c.person_b_id
       WHERE c.person_a_id = ? OR c.person_b_id = ? ORDER BY contact_at DESC LIMIT 30`,
    )
    .all(id, id, id, id);

  const graph = aggregate(net);
  const mine = centrality(graph, 0.05).find((row) => row.person_id === id) ?? null;
  const neighbors = [...(graph.neighbors.get(id) ?? [])]
    .map(([other, pair]) => ({ person: person_card(net, other), risk: pair.risk, minutes: pair.minutes, settings: pair.settings, events: pair.events }))
    .sort((x, y) => y.risk - x.risk)
    .slice(0, 12);

  const source = net.cases.has(id) ? infer_source(net, id) : null;
  res.json({
    person: db
      .prepare(
        `SELECT p.*, p.first_name || ' ' || p.last_name AS full_name, CAST((julianday('now') - julianday(p.birth_date)) / 365.25 AS INTEGER) AS age,
           h.name AS household_name, w.name AS workplace_name FROM person p LEFT JOIN household h ON h.id = p.household_id LEFT JOIN place w ON w.id = p.workplace_id WHERE p.id = ?`,
      )
      .get(id),
    household,
    household_members: members,
    cases,
    tests,
    quarantines,
    visits,
    contacts,
    centrality: mine,
    strongest_links: neighbors,
    likely_source: source && source.candidates[0] ? { ...source.candidates[0], person: person_card(net, source.candidates[0].person_id) } : null,
  });
}) as RequestHandler);

insight_router.get('/people/:id/timeline', ((req, res) => {
  const id = parse_id(req.params.id);
  const exists = db.prepare('SELECT 1 FROM person WHERE id = ?').get(id);
  if (!exists) throw not_found('person not found');
  interface Entry {
    at: string;
    kind: string;
    title: string;
    detail: string;
  }
  const entries: Entry[] = [];
  for (const row of db.prepare(`SELECT v.arrived_at, v.departed_at, pl.name FROM visit v JOIN place pl ON pl.id = v.place_id WHERE v.person_id = ?`).all(id) as { arrived_at: string; departed_at: string; name: string }[]) {
    entries.push({ at: row.arrived_at, kind: 'visit', title: `Visited ${row.name}`, detail: `${Math.round((Date.parse(row.departed_at) - Date.parse(row.arrived_at)) / 60000)} minutes` });
  }
  for (const row of db
    .prepare(
      `SELECT c.contact_at, c.duration_min, c.setting, c.distance, CASE WHEN c.person_a_id = ? THEN b.first_name || ' ' || b.last_name ELSE a.first_name || ' ' || a.last_name END AS other_name
       FROM contact c JOIN person a ON a.id = c.person_a_id JOIN person b ON b.id = c.person_b_id WHERE c.person_a_id = ? OR c.person_b_id = ?`,
    )
    .all(id, id, id) as { contact_at: string; duration_min: number; setting: string; distance: string; other_name: string }[]) {
    entries.push({ at: row.contact_at, kind: 'contact', title: `Contact with ${row.other_name}`, detail: `${row.duration_min} minutes, ${row.distance}, ${row.setting}` });
  }
  for (const row of db.prepare(`SELECT taken_at, test_type, result FROM lab_test WHERE person_id = ?`).all(id) as { taken_at: string; test_type: string; result: string }[]) {
    entries.push({ at: row.taken_at, kind: 'test', title: `${row.test_type.replace('_', ' ')} test`, detail: row.result });
  }
  for (const row of db.prepare(`SELECT status, onset_date, reported_date, confirmed_date, outcome_date FROM case_record WHERE person_id = ?`).all(id) as {
    status: string;
    onset_date: string | null;
    reported_date: string;
    confirmed_date: string | null;
    outcome_date: string | null;
  }[]) {
    if (row.onset_date) entries.push({ at: `${row.onset_date}T00:00:00.000Z`, kind: 'case', title: 'Symptom onset', detail: '' });
    entries.push({ at: `${row.reported_date}T00:00:00.000Z`, kind: 'case', title: 'Case reported', detail: row.status });
    if (row.confirmed_date) entries.push({ at: `${row.confirmed_date}T00:00:00.000Z`, kind: 'case', title: 'Case confirmed', detail: '' });
    if (row.outcome_date) entries.push({ at: `${row.outcome_date}T00:00:00.000Z`, kind: 'case', title: 'Case outcome', detail: row.status });
  }
  for (const row of db.prepare(`SELECT kind, start_date, end_date, status, location FROM quarantine WHERE person_id = ?`).all(id) as { kind: string; start_date: string; end_date: string; status: string; location: string }[]) {
    entries.push({ at: `${row.start_date}T00:00:00.000Z`, kind: 'quarantine', title: `${row.kind} started`, detail: `${row.location}, until ${row.end_date}` });
    if (row.status !== 'active') entries.push({ at: `${row.end_date}T00:00:00.000Z`, kind: 'quarantine', title: `${row.kind} ${row.status.replace('_', ' ')}`, detail: '' });
  }
  for (const row of db.prepare(`SELECT checked_at, status, temperature_c, symptoms FROM checkin WHERE person_id = ?`).all(id) as { checked_at: string; status: string; temperature_c: number | null; symptoms: string }[]) {
    entries.push({ at: row.checked_at, kind: 'checkin', title: `Check-in: ${row.status}`, detail: [row.temperature_c !== null ? `${row.temperature_c} C` : '', row.symptoms].filter(Boolean).join(', ') });
  }
  entries.sort((x, y) => y.at.localeCompare(x.at));
  res.json({ items: entries.slice(0, 200) });
}) as RequestHandler);

insight_router.get('/places/:id/insight', ((req, res) => {
  const id = parse_id(req.params.id);
  const net = build_network(db);
  const place = net.places.get(id);
  if (!place) throw not_found('place not found');
  const visitors = db
    .prepare(
      `SELECT v.id, v.person_id, v.arrived_at, v.departed_at, v.mask_worn, p.first_name || ' ' || p.last_name AS person_name, p.status
       FROM visit v JOIN person p ON p.id = v.person_id WHERE v.place_id = ? ORDER BY v.arrived_at DESC LIMIT 60`,
    )
    .all(id);
  const spot = hotspots(net).find((item) => item.place_id === id) ?? null;
  const unique = count('SELECT COUNT(DISTINCT person_id) AS count FROM visit WHERE place_id = ?', id);
  res.json({
    place,
    unique_visitors: unique,
    visitors,
    hotspot: spot ? { ...spot, first_at: spot.first_at ? new Date(spot.first_at).toISOString() : null, last_at: spot.last_at ? new Date(spot.last_at).toISOString() : null } : null,
    recommendation: spot && spot.infectious_visitors >= 3 ? 'Close for cleaning and notify visitors from the exposure window.' : spot ? 'Notify exposed visitors and review ventilation.' : 'No infectious visitors recorded.',
  });
}) as RequestHandler);

export const alert_router = Router();

alert_router.get('/', ((req, res) => {
  const open_only = req.query.open === 'true';
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const where: string[] = [];
  const params: unknown[] = [];
  if (open_only) where.push('a.acknowledged_at IS NULL');
  if (type) {
    where.push('a.type = ?');
    params.push(type);
  }
  const items = db
    .prepare(
      `SELECT a.*, p.first_name || ' ' || p.last_name AS person_name, pl.name AS place_name, u.name AS acknowledged_by_name
       FROM alert a LEFT JOIN person p ON p.id = a.person_id LEFT JOIN place pl ON pl.id = a.place_id LEFT JOIN "user" u ON u.id = a.acknowledged_by
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY a.created_at DESC LIMIT 200`,
    )
    .all(...(params as never[]));
  res.json({ items });
}) as RequestHandler);

alert_router.post('/ack_all', require_staff, ((req, res) => {
  const result = db.prepare(`UPDATE alert SET acknowledged_by = ?, acknowledged_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE acknowledged_at IS NULL`).run(req.user!.id);
  res.json({ updated: result.changes });
}) as RequestHandler);

alert_router.post('/:id/ack', require_staff, ((req, res) => {
  const id = parse_id(req.params.id);
  const result = db.prepare(`UPDATE alert SET acknowledged_by = ?, acknowledged_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`).run(req.user!.id, id);
  if (result.changes === 0) throw not_found('alert not found');
  res.json({ ok: true });
}) as RequestHandler);

