import { Router, type RequestHandler } from 'express';
import { db } from '../db/connection.js';
import { require_staff } from '../auth/middleware.js';
import { raise_alert } from '../domain/alerts.js';
import { sync_person_status } from '../domain/status.js';
import { not_found } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import { crud_router } from '../utils/crud.js';
import { today_string } from '../utils/time.js';
import { parse_id } from '../utils/validate.js';
import {
  case_schema,
  checkin_schema,
  contact_schema,
  disease_schema,
  household_schema,
  person_schema,
  place_schema,
  quarantine_schema,
  task_schema,
  test_schema,
  visit_schema,
} from './schemas.js';

const person_name = (id: number) => {
  const row = db.prepare('SELECT first_name, last_name FROM person WHERE id = ?').get(id) as
    | { first_name: string; last_name: string }
    | undefined;
  return row ? `${row.first_name} ${row.last_name}` : 'Unknown';
};

const AGE_SQL = `CAST((julianday('now') - julianday(p.birth_date)) / 365.25 AS INTEGER)`;

export const people_router = crud_router({
  table: 'person',
  entity: 'person',
  select: `SELECT p.*, p.first_name || ' ' || p.last_name AS full_name, ${AGE_SQL} AS age,
      h.name AS household_name, w.name AS workplace_name,
      (SELECT COUNT(*) FROM contact c WHERE c.person_a_id = p.id OR c.person_b_id = p.id) AS contact_count,
      (SELECT COUNT(*) FROM visit v WHERE v.person_id = p.id) AS visit_count
    FROM person p LEFT JOIN household h ON h.id = p.household_id LEFT JOIN place w ON w.id = p.workplace_id`,
  search: ['full_name', 'contact_number', 'barangay', 'occupation', 'address'],
  filters: { status: 'status', barangay: 'barangay', sex: 'sex', household_id: 'household_id' },
  order: 'last_name COLLATE NOCASE, first_name COLLATE NOCASE',
  create_schema: person_schema,
  update_schema: person_schema.partial(),
  delete_roles: ['admin'],
});

export const household_router = crud_router({
  table: 'household',
  entity: 'household',
  select: `SELECT h.*, (SELECT COUNT(*) FROM person p WHERE p.household_id = h.id) AS member_count FROM household h`,
  search: ['name', 'address', 'barangay'],
  filters: { barangay: 'barangay' },
  order: 'name COLLATE NOCASE',
  create_schema: household_schema,
  update_schema: household_schema.partial(),
});

export const place_router = crud_router({
  table: 'place',
  entity: 'place',
  select: `SELECT pl.*, (SELECT COUNT(*) FROM visit v WHERE v.place_id = pl.id) AS visit_count FROM place pl`,
  search: ['name', 'address', 'barangay'],
  filters: { type: 'type', barangay: 'barangay', is_closed: 'is_closed' },
  order: 'name COLLATE NOCASE',
  create_schema: place_schema,
  update_schema: place_schema.partial(),
  delete_roles: ['admin'],
});

export const visit_router = crud_router({
  table: 'visit',
  entity: 'visit',
  select: `SELECT v.*, p.first_name || ' ' || p.last_name AS person_name, pl.name AS place_name, pl.type AS place_type
    FROM visit v JOIN person p ON p.id = v.person_id JOIN place pl ON pl.id = v.place_id`,
  search: ['person_name', 'place_name'],
  filters: { person_id: 'person_id', place_id: 'place_id', __date: 'arrived_at' },
  order: 'arrived_at DESC',
  create_schema: visit_schema.refine((value) => value.departed_at > value.arrived_at, 'departure must be after arrival'),
  update_schema: visit_schema.partial(),
});

export const contact_router = crud_router({
  table: 'contact',
  entity: 'contact',
  select: `SELECT c.*, a.first_name || ' ' || a.last_name AS person_a_name, b.first_name || ' ' || b.last_name AS person_b_name,
      pl.name AS place_name
    FROM contact c JOIN person a ON a.id = c.person_a_id JOIN person b ON b.id = c.person_b_id LEFT JOIN place pl ON pl.id = c.place_id`,
  search: ['person_a_name', 'person_b_name', 'place_name'],
  filters: { setting: 'setting', person_a_id: 'person_a_id', person_b_id: 'person_b_id', __date: 'contact_at' },
  order: 'contact_at DESC',
  create_schema: contact_schema.refine((value) => value.person_a_id !== value.person_b_id, 'choose two different people'),
  update_schema: contact_schema.partial(),
  inject_create: (actor, body) => ({ ...body, recorded_by: actor.id }),
});

const CASE_SELECT = `SELECT cr.*, p.first_name || ' ' || p.last_name AS person_name, p.barangay AS barangay, d.name AS disease_name,
    src.first_name || ' ' || src.last_name AS infected_by_name
  FROM case_record cr JOIN person p ON p.id = cr.person_id JOIN disease d ON d.id = cr.disease_id
  LEFT JOIN person src ON src.id = cr.infected_by_id`;

function after_case_write(id: number) {
  const row = db.prepare('SELECT * FROM case_record WHERE id = ?').get(id) as
    | { id: number; person_id: number; status: string; confirmed_date: string | null; outcome_date: string | null; disease_id: number }
    | undefined;
  if (!row) return;
  const today = today_string();
  if (row.status === 'confirmed' && !row.confirmed_date) db.prepare('UPDATE case_record SET confirmed_date = ? WHERE id = ?').run(today, id);
  if ((row.status === 'recovered' || row.status === 'deceased') && !row.outcome_date) {
    db.prepare('UPDATE case_record SET outcome_date = ? WHERE id = ?').run(today, id);
  }
  sync_person_status(db, row.person_id);
  if (row.status === 'confirmed') {
    raise_alert(db, {
      type: 'new_case',
      body: `New confirmed case: ${person_name(row.person_id)}. Start contact tracing.`,
      person_id: row.person_id,
      case_id: id,
      dedupe_key: `case:${id}:confirmed`,
    });
  }
}

export const case_router = crud_router({
  table: 'case_record',
  entity: 'case',
  select: CASE_SELECT,
  search: ['person_name', 'barangay', 'symptoms'],
  filters: { status: 'status', severity: 'severity', disease_id: 'disease_id', person_id: 'person_id', barangay: 'barangay', __date: 'reported_date' },
  order: 'reported_date DESC, id DESC',
  create_schema: case_schema,
  update_schema: case_schema.partial(),
  after_write: (id) => after_case_write(id),
  after_delete: (row) => sync_person_status(db, row.person_id as number),
});

export const test_router = crud_router({
  table: 'lab_test',
  entity: 'test',
  select: `SELECT t.*, p.first_name || ' ' || p.last_name AS person_name, d.name AS disease_name
    FROM lab_test t JOIN person p ON p.id = t.person_id JOIN disease d ON d.id = t.disease_id`,
  search: ['person_name', 'lab_name'],
  filters: { result: 'result', test_type: 'test_type', person_id: 'person_id', __date: 'taken_at' },
  order: 'taken_at DESC',
  create_schema: test_schema,
  update_schema: test_schema.partial(),
  after_write: (id, actor) => {
    const row = db.prepare('SELECT * FROM lab_test WHERE id = ?').get(id) as
      | { id: number; person_id: number; disease_id: number; result: string; taken_at: string }
      | undefined;
    if (!row) return;
    if (row.result === 'positive') {
      const existing = db
        .prepare(`SELECT id, status FROM case_record WHERE person_id = ? AND disease_id = ? AND status <> 'ruled_out' ORDER BY id DESC LIMIT 1`)
        .get(row.person_id, row.disease_id) as { id: number; status: string } | undefined;
      const today = today_string();
      if (!existing) {
        const created = db
          .prepare(
            `INSERT INTO case_record (person_id, disease_id, status, severity, detection, reported_date, confirmed_date, source_note)
             VALUES (?, ?, 'confirmed', 'mild', 'screening', ?, ?, 'created from a positive test')`,
          )
          .run(row.person_id, row.disease_id, today, today);
        const case_id = Number(created.lastInsertRowid);
        write_audit_log(db, { actor_id: actor.id, action: 'case.create', target_type: 'case', target_id: case_id });
        after_case_write(case_id);
      } else if (existing.status === 'suspected' || existing.status === 'probable') {
        db.prepare(`UPDATE case_record SET status = 'confirmed', confirmed_date = COALESCE(confirmed_date, ?) WHERE id = ?`).run(today, existing.id);
        after_case_write(existing.id);
      }
    }
    sync_person_status(db, row.person_id);
  },
  after_delete: (row) => sync_person_status(db, row.person_id as number),
});

export const quarantine_router = (() => {
  const router = crud_router({
    table: 'quarantine',
    entity: 'quarantine',
    select: `SELECT q.*, p.first_name || ' ' || p.last_name AS person_name, p.barangay AS barangay, p.contact_number AS contact_number,
        CAST(julianday(q.end_date) - julianday(date('now', '+8 hours')) AS INTEGER) AS days_left,
        (SELECT MAX(checked_at) FROM checkin c WHERE c.quarantine_id = q.id) AS last_checkin,
        (SELECT status FROM checkin c WHERE c.quarantine_id = q.id ORDER BY checked_at DESC LIMIT 1) AS last_checkin_status
      FROM quarantine q JOIN person p ON p.id = q.person_id`,
    search: ['person_name', 'barangay'],
    filters: { status: 'status', kind: 'kind', person_id: 'person_id', location: 'location' },
    order: `CASE status WHEN 'active' THEN 0 ELSE 1 END, end_date`,
    create_schema: quarantine_schema.refine((value) => value.end_date >= value.start_date, 'end date must not be before the start date'),
    update_schema: quarantine_schema.partial(),
    inject_create: (actor, body) => ({ ...body, created_by: actor.id }),
    after_write: (id) => {
      const row = db.prepare('SELECT person_id FROM quarantine WHERE id = ?').get(id) as { person_id: number } | undefined;
      if (row) sync_person_status(db, row.person_id);
    },
    after_delete: (row) => sync_person_status(db, row.person_id as number),
  });

  const extra = Router();
  extra.get('/:id/checkins', ((req, res) => {
    const id = parse_id(req.params.id);
    const items = db.prepare('SELECT * FROM checkin WHERE quarantine_id = ? ORDER BY checked_at DESC').all(id);
    res.json({ items });
  }) as RequestHandler);

  extra.post('/:id/checkins', require_staff, ((req, res) => {
    const id = parse_id(req.params.id);
    const body = checkin_schema.parse(req.body ?? {});
    const record = db.prepare('SELECT id, person_id, status FROM quarantine WHERE id = ?').get(id) as
      | { id: number; person_id: number; status: string }
      | undefined;
    if (!record) throw not_found('quarantine record not found');
    const result = db
      .prepare(
        `INSERT INTO checkin (quarantine_id, person_id, checked_at, temperature_c, symptoms, status, notes, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, record.person_id, body.checked_at, body.temperature_c, body.symptoms, body.status, body.notes, req.user!.id);
    write_audit_log(db, { actor_id: req.user!.id, action: 'checkin.create', target_type: 'quarantine', target_id: id });

    const feverish = body.temperature_c !== null && body.temperature_c >= 37.8;
    if (body.status === 'symptomatic' || feverish) {
      raise_alert(db, {
        type: 'symptomatic_checkin',
        body: `${person_name(record.person_id)} reported symptoms during monitoring${feverish ? ` (${body.temperature_c} C)` : ''}. Arrange a test.`,
        person_id: record.person_id,
        dedupe_key: `symptoms:${Number(result.lastInsertRowid)}`,
      });
      const open_test = db
        .prepare(`SELECT 1 FROM task WHERE person_id = ? AND kind = 'test' AND status = 'open'`)
        .get(record.person_id);
      if (!open_test) {
        db.prepare(`INSERT INTO task (person_id, kind, title, due_date, status, assigned_to) VALUES (?, 'test', ?, ?, 'open', ?)`).run(
          record.person_id,
          'Arrange test after symptomatic check-in',
          today_string(),
          req.user!.id,
        );
      }
    }
    res.status(201).json({ item: db.prepare('SELECT * FROM checkin WHERE id = ?').get(Number(result.lastInsertRowid)) });
  }) as RequestHandler);

  const combined = Router();
  combined.use(extra);
  combined.use(router);
  return combined;
})();

export const task_router = crud_router({
  table: 'task',
  entity: 'task',
  select: `SELECT t.*, p.first_name || ' ' || p.last_name AS person_name, p.contact_number AS contact_number, u.name AS assignee_name
    FROM task t JOIN person p ON p.id = t.person_id LEFT JOIN "user" u ON u.id = t.assigned_to`,
  search: ['person_name', 'title'],
  filters: { status: 'status', kind: 'kind', assigned_to: 'assigned_to', person_id: 'person_id' },
  order: `CASE status WHEN 'open' THEN 0 ELSE 1 END, due_date`,
  create_schema: task_schema,
  update_schema: task_schema.partial(),
});

export const disease_router = crud_router({
  table: 'disease',
  entity: 'disease',
  select: `SELECT d.*, (SELECT COUNT(*) FROM case_record c WHERE c.disease_id = d.id) AS case_count FROM disease d`,
  search: ['name', 'code'],
  filters: {},
  order: 'name COLLATE NOCASE',
  create_schema: disease_schema.refine((value) => value.incubation_max_days >= value.incubation_min_days, 'maximum incubation must not be below the minimum'),
  update_schema: disease_schema.partial(),
  delete_roles: ['admin'],
});
