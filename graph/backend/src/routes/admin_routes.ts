import { Router, type RequestHandler } from 'express';
import { db } from '../db/connection.js';
import { require_staff } from '../auth/middleware.js';
import { to_csv } from '../utils/csv.js';

export const audit_router = Router();

audit_router.get('/', ((req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const action = typeof req.query.action === 'string' ? req.query.action : '';
  const where: string[] = [];
  const params: unknown[] = [];
  if (q) {
    where.push('(u.name LIKE ? OR a.action LIKE ? OR a.target_type LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (action) {
    where.push('a.action LIKE ?');
    params.push(`%.${action}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const total = (db.prepare(`SELECT COUNT(*) AS count FROM audit_log a LEFT JOIN "user" u ON u.id = a.actor_id ${clause}`).get(...(params as never[])) as { count: number }).count;
  const items = db
    .prepare(`SELECT a.*, u.name AS actor_name FROM audit_log a LEFT JOIN "user" u ON u.id = a.actor_id ${clause} ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`)
    .all(...(params as never[]), limit, offset);
  res.json({ items, total });
}) as RequestHandler);

export const report_router = Router();
report_router.use(require_staff);

const send_csv = (res: Parameters<RequestHandler>[1], name: string, headers: string[], rows: (string | number | null)[][]) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.send(to_csv(headers, rows));
};

report_router.get('/line_list.csv', ((_req, res) => {
  const rows = db
    .prepare(
      `SELECT cr.id, p.first_name || ' ' || p.last_name AS name, p.sex, p.birth_date, p.barangay, p.address, p.contact_number, d.name AS disease, cr.status, cr.severity,
         cr.detection, cr.onset_date, cr.reported_date, cr.confirmed_date, cr.outcome_date, cr.hospitalized, p.vaccine_doses, p.comorbidities,
         src.first_name || ' ' || src.last_name AS infected_by
       FROM case_record cr JOIN person p ON p.id = cr.person_id JOIN disease d ON d.id = cr.disease_id LEFT JOIN person src ON src.id = cr.infected_by_id
       ORDER BY cr.reported_date DESC`,
    )
    .all() as Record<string, string | number | null>[];
  send_csv(
    res,
    'line_list.csv',
    ['case id', 'name', 'sex', 'birth date', 'barangay', 'address', 'contact number', 'disease', 'status', 'severity', 'detection', 'onset', 'reported', 'confirmed', 'outcome', 'hospitalized', 'vaccine doses', 'comorbidities', 'infected by'],
    rows.map((row) => Object.values(row)),
  );
}) as RequestHandler);

report_router.get('/contacts.csv', ((_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, a.first_name || ' ' || a.last_name, b.first_name || ' ' || b.last_name, c.contact_at, c.duration_min, c.distance, c.mask, c.setting, pl.name
       FROM contact c JOIN person a ON a.id = c.person_a_id JOIN person b ON b.id = c.person_b_id LEFT JOIN place pl ON pl.id = c.place_id ORDER BY c.contact_at DESC`,
    )
    .all() as Record<string, string | number | null>[];
  send_csv(res, 'contacts.csv', ['id', 'person a', 'person b', 'contact at', 'minutes', 'distance', 'mask', 'setting', 'place'], rows.map((row) => Object.values(row)));
}) as RequestHandler);

report_router.get('/quarantine.csv', ((_req, res) => {
  const rows = db
    .prepare(
      `SELECT q.id, p.first_name || ' ' || p.last_name, p.barangay, p.contact_number, q.kind, q.location, q.start_date, q.end_date, q.status, q.reason
       FROM quarantine q JOIN person p ON p.id = q.person_id ORDER BY q.status, q.end_date`,
    )
    .all() as Record<string, string | number | null>[];
  send_csv(res, 'quarantine.csv', ['id', 'name', 'barangay', 'contact number', 'kind', 'location', 'start', 'end', 'status', 'reason'], rows.map((row) => Object.values(row)));
}) as RequestHandler);

report_router.get('/barangay_summary.csv', ((_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.barangay, COUNT(DISTINCT p.id) AS people,
         SUM(CASE WHEN p.status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed,
         SUM(CASE WHEN p.status = 'exposed' THEN 1 ELSE 0 END) AS exposed,
         SUM(CASE WHEN p.status = 'recovered' THEN 1 ELSE 0 END) AS recovered,
         SUM(CASE WHEN p.status = 'deceased' THEN 1 ELSE 0 END) AS deceased
       FROM person p GROUP BY p.barangay ORDER BY confirmed DESC, p.barangay`,
    )
    .all() as Record<string, string | number | null>[];
  send_csv(res, 'barangay_summary.csv', ['barangay', 'people', 'confirmed', 'exposed', 'recovered', 'deceased'], rows.map((row) => Object.values(row)));
}) as RequestHandler);
