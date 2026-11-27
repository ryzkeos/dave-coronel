import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { require_staff } from '../auth/middleware.js';
import type { AuthUser } from '../auth/auth_types.js';
import { not_found, conflict } from './app_error.js';
import { write_audit_log } from './audit.js';
import { parse_id } from './validate.js';

export interface CrudConfig {
  table: string;
  entity: string;
  select: string;
  search: string[];
  filters: Record<string, string>;
  order: string;
  create_schema: z.ZodType<Record<string, unknown>>;
  update_schema: z.ZodType<Record<string, unknown>>;
  delete_roles?: ('admin' | 'tracer')[];
  inject_create?: (actor: AuthUser, body: Record<string, unknown>) => Record<string, unknown>;
  after_write?: (id: number, actor: AuthUser, body: Record<string, unknown>) => void;
  after_delete?: (row: Record<string, unknown>) => void;
  before_delete?: (id: number) => void;
}

const is_fk_violation = (error: unknown) => (error as { code?: string } | null)?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY';
const is_constraint = (error: unknown) => String((error as { code?: string } | null)?.code ?? '').startsWith('SQLITE_CONSTRAINT');

const to_db = (value: unknown) => (typeof value === 'boolean' ? (value ? 1 : 0) : value === undefined ? null : value);

export function crud_router(config: CrudConfig): Router {
  const router = Router();

  router.get('/', ((req, res) => {
    const where: string[] = [];
    const params: unknown[] = [];
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q && config.search.length > 0) {
      where.push(`(${config.search.map((column) => `${column} LIKE ?`).join(' OR ')})`);
      for (let i = 0; i < config.search.length; i += 1) params.push(`%${q}%`);
    }
    for (const [name, column] of Object.entries(config.filters)) {
      const value = req.query[name];
      if (typeof value === 'string' && value !== '') {
        where.push(`${column} = ?`);
        params.push(value);
      }
    }
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const date_column = config.filters.__date;
    if (date_column && from) {
      where.push(`substr(${date_column}, 1, 10) >= ?`);
      params.push(from);
    }
    if (date_column && to) {
      where.push(`substr(${date_column}, 1, 10) <= ?`);
      params.push(to);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const total = (
      db.prepare(`SELECT COUNT(*) AS count FROM (${config.select}) t ${clause}`).get(...(params as never[])) as { count: number }
    ).count;
    const items = db
      .prepare(`SELECT * FROM (${config.select}) t ${clause} ORDER BY ${config.order} LIMIT ? OFFSET ?`)
      .all(...(params as never[]), limit, offset);
    res.json({ items, total });
  }) as RequestHandler);

  router.get('/:id', ((req, res) => {
    const id = parse_id(req.params.id);
    const row = db.prepare(`SELECT * FROM (${config.select}) t WHERE id = ?`).get(id);
    if (!row) throw not_found(`${config.entity} not found`);
    res.json({ item: row });
  }) as RequestHandler);

  router.post('/', require_staff, ((req, res) => {
    const actor = req.user!;
    let body = config.create_schema.parse(req.body ?? {});
    if (config.inject_create) body = config.inject_create(actor, body);
    const columns = Object.keys(body);
    let id: number;
    try {
      const result = db
        .prepare(`INSERT INTO ${config.table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
        .run(...columns.map((column) => to_db(body[column])) as never[]);
      id = Number(result.lastInsertRowid);
    } catch (error) {
      if (is_fk_violation(error)) throw conflict('invalid_reference', 'a linked record does not exist');
      if (is_constraint(error)) throw conflict('constraint_failed', 'the values break a data rule');
      throw error;
    }
    write_audit_log(db, { actor_id: actor.id, action: `${config.entity}.create`, target_type: config.entity, target_id: id });
    config.after_write?.(id, actor, body);
    res.status(201).json({ item: db.prepare(`SELECT * FROM (${config.select}) t WHERE id = ?`).get(id) });
  }) as RequestHandler);

  router.patch('/:id', require_staff, ((req, res) => {
    const actor = req.user!;
    const id = parse_id(req.params.id);
    const body = config.update_schema.parse(req.body ?? {});
    const columns = Object.keys(body);
    const exists = db.prepare(`SELECT id FROM ${config.table} WHERE id = ?`).get(id);
    if (!exists) throw not_found(`${config.entity} not found`);
    if (columns.length > 0) {
      try {
        db.prepare(`UPDATE ${config.table} SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`).run(
          ...columns.map((column) => to_db(body[column])),
          id,
        );
      } catch (error) {
        if (is_fk_violation(error)) throw conflict('invalid_reference', 'a linked record does not exist');
        if (is_constraint(error)) throw conflict('constraint_failed', 'the values break a data rule');
        throw error;
      }
    }
    write_audit_log(db, { actor_id: actor.id, action: `${config.entity}.update`, target_type: config.entity, target_id: id });
    config.after_write?.(id, actor, body);
    res.json({ item: db.prepare(`SELECT * FROM (${config.select}) t WHERE id = ?`).get(id) });
  }) as RequestHandler);

  router.delete('/:id', require_staff, ((req, res) => {
    const actor = req.user!;
    const id = parse_id(req.params.id);
    const roles = config.delete_roles ?? ['admin', 'tracer'];
    if (!roles.includes(actor.role as 'admin' | 'tracer')) throw conflict('not_allowed', 'only an admin can delete this record');
    const row = db.prepare(`SELECT * FROM ${config.table} WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
    if (!row) throw not_found(`${config.entity} not found`);
    config.before_delete?.(id);
    try {
      db.prepare(`DELETE FROM ${config.table} WHERE id = ?`).run(id);
    } catch (error) {
      if (is_fk_violation(error)) throw conflict('in_use', 'this record is used by other records');
      throw error;
    }
    write_audit_log(db, { actor_id: actor.id, action: `${config.entity}.delete`, target_type: config.entity, target_id: id });
    config.after_delete?.(row);
    res.json({ ok: true });
  }) as RequestHandler);

  return router;
}
