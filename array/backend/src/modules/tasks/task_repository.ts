import type { Db } from "../../infrastructure/database/connection.js";
import type { TaskPriority } from "../../shared/constants/domain.js";

export interface Task {
  id: number;
  task_date: string;
  title: string;
  notes: string;
  start_time: string | null;
  priority: TaskPriority;
  done: boolean;
  created_at: string;
  updated_at: string;
}

interface TaskRow extends Omit<Task, "done"> {
  done: 0 | 1;
}

const COLUMNS = "id, task_date, title, notes, start_time, priority, done, created_at, updated_at";

const to_task = (row: TaskRow): Task => ({ ...row, done: row.done === 1 });

export interface TaskFilter {
  from?: string;
  to?: string;
  done?: boolean;
  q?: string;
  limit: number;
}

/** every query is scoped to the owner. one user can never read or change another user's task. */
export function list_tasks(db: Db, user_id: number, filter: TaskFilter): { tasks: Task[]; total: number } {
  const where = ["user_id = ?"];
  const values: (string | number)[] = [user_id];
  if (filter.from) (where.push("task_date >= ?"), values.push(filter.from));
  if (filter.to) (where.push("task_date <= ?"), values.push(filter.to));
  if (filter.done !== undefined) (where.push("done = ?"), values.push(filter.done ? 1 : 0));
  if (filter.q) {
    where.push("(title LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\')");
    const like = `%${filter.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
    values.push(like, like);
  }
  const clause = where.join(" AND ");
  const total = (db.prepare(`SELECT COUNT(*) AS count FROM task WHERE ${clause}`).get(...values) as { count: number }).count;
  // all day tasks (no time) come first, then by time, then in the order they were added
  const rows = db
    .prepare(`SELECT ${COLUMNS} FROM task WHERE ${clause} ORDER BY task_date, start_time IS NOT NULL, start_time, id LIMIT ?`)
    .all(...values, filter.limit) as TaskRow[];
  return { tasks: rows.map(to_task), total };
}

export function find_task(db: Db, user_id: number, id: number): Task | undefined {
  const row = db.prepare(`SELECT ${COLUMNS} FROM task WHERE id = ? AND user_id = ?`).get(id, user_id) as TaskRow | undefined;
  return row ? to_task(row) : undefined;
}

export interface NewTask {
  task_date: string;
  title: string;
  notes?: string;
  start_time?: string | null;
  priority: TaskPriority;
}

export function insert_task(db: Db, user_id: number, task: NewTask): Task {
  const result = db
    .prepare("INSERT INTO task (user_id, task_date, title, notes, start_time, priority) VALUES (?, ?, ?, ?, ?, ?)")
    .run(user_id, task.task_date, task.title, task.notes ?? "", task.start_time ?? null, task.priority);
  return find_task(db, user_id, Number(result.lastInsertRowid)) as Task;
}

export type TaskChanges = Partial<NewTask & { done: boolean }>;

export function update_task(db: Db, user_id: number, id: number, changes: TaskChanges): Task | undefined {
  const current = find_task(db, user_id, id);
  if (!current) return undefined;
  const next = {
    task_date: changes.task_date ?? current.task_date,
    title: changes.title ?? current.title,
    notes: "notes" in changes ? (changes.notes ?? "") : current.notes,
    start_time: "start_time" in changes ? (changes.start_time ?? null) : current.start_time,
    priority: changes.priority ?? current.priority,
    done: changes.done ?? current.done,
  };
  db.prepare(
    `UPDATE task SET task_date = ?, title = ?, notes = ?, start_time = ?, priority = ?, done = ?,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND user_id = ?`,
  ).run(next.task_date, next.title, next.notes, next.start_time, next.priority, next.done ? 1 : 0, id, user_id);
  return find_task(db, user_id, id);
}

export function delete_task(db: Db, user_id: number, id: number): boolean {
  return db.prepare("DELETE FROM task WHERE id = ? AND user_id = ?").run(id, user_id).changes > 0;
}
