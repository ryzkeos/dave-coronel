import { Router } from "express";
import { z } from "zod";
import { db, get_all, get_one, run } from "../db/connection.js";
import { can_manage, require_auth, require_role } from "../middleware/auth.js";
import { CHILD_KIND, type AuthUser, type NodeRow } from "../types.js";
import { log_activity } from "../utils/activity.js";
import { AppError, forbidden } from "../utils/errors.js";
import { assert_found, int_param, now_iso } from "../utils/helpers.js";
import { optional_text, parse, text } from "../utils/validate.js";

export const nodes_router = Router();

nodes_router.get("/tree", require_auth, (req, res) => {
  const user = req.user as AuthUser;
  const hide_drafts = user.role === "student";
  const nodes = get_all(
    `SELECT n.id, n.parent_id, n.kind, n.name, n.description, n.position, n.created_by, n.created_at, n.updated_at,
       q.status AS quiz_status, q.duration_minutes, q.open_at, q.close_at,
       (SELECT COUNT(*) FROM questions WHERE quiz_id = n.id) AS question_count,
       (SELECT COALESCE(SUM(points), 0) FROM questions WHERE quiz_id = n.id) AS total_points
     FROM nodes n LEFT JOIN quizzes q ON q.node_id = n.id
     ${hide_drafts ? "WHERE n.kind != 'quiz_file' OR q.status = 'published'" : ""}
     ORDER BY n.position, n.name COLLATE NOCASE`,
  );
  res.json({ nodes });
});

const create_schema = z.object({
  parent_id: z.number("Parent is required.").int().min(1, "Parent is required."),
  name: text("Name", 120),
  description: optional_text("Description", 500),
});

function assert_unique_name(parent_id: number, name: string, ignore_id?: number) {
  const clash = get_one<{ id: number }>(
    "SELECT id FROM nodes WHERE parent_id = ? AND name = ? COLLATE NOCASE AND id != ?",
    parent_id,
    name,
    ignore_id ?? 0,
  );
  if (clash)
    throw new AppError(409, "name_taken", "An Item With This Name Already Exists Here.", {
      name: "An item with this name already exists here.",
    });
}

const insert_node = db.transaction((parent: NodeRow, kind: string, name: string, description: string | null, user_id: number) => {
  const now = now_iso();
  const next = get_one<{ next: number }>(
    "SELECT COALESCE(MAX(position), 0) + 1 AS next FROM nodes WHERE parent_id = ?",
    parent.id,
  );
  const result = run(
    "INSERT INTO nodes (parent_id, kind, name, description, position, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    parent.id,
    kind,
    name,
    description,
    next?.next ?? 1,
    user_id,
    now,
    now,
  );
  const id = Number(result.lastInsertRowid);
  if (kind === "quiz_file") run("INSERT INTO quizzes (node_id, updated_at) VALUES (?, ?)", id, now);
  return id;
});

nodes_router.post("/nodes", require_role("admin", "teacher"), (req, res) => {
  const user = req.user as AuthUser;
  const body = parse(create_schema, req.body);
  const parent = assert_found(get_one<NodeRow>("SELECT * FROM nodes WHERE id = ?", body.parent_id), "Parent");
  const kind = CHILD_KIND[parent.kind];
  if (!kind) throw new AppError(400, "bad_request", "Quiz Files Cannot Have Items Below Them.");
  assert_unique_name(parent.id, body.name);
  const id = insert_node(parent, kind, body.name, body.description, user.id);
  log_activity(user.id, "node_create", "node", id, `${kind}: ${body.name}`);
  res.status(201).json({ node: get_one<NodeRow>("SELECT * FROM nodes WHERE id = ?", id) });
});

const update_schema = z.object({
  name: text("Name", 120),
  description: optional_text("Description", 500),
});

nodes_router.patch("/nodes/:id", require_role("admin", "teacher"), (req, res) => {
  const user = req.user as AuthUser;
  const id = int_param(req, "id");
  const node = assert_found(get_one<NodeRow>("SELECT * FROM nodes WHERE id = ?", id));
  if (node.kind === "all_subjects") throw forbidden("The Root Item Cannot Be Changed.");
  if (!can_manage(user, node.created_by)) throw forbidden("Only The Creator Or An Admin Can Edit This Item.");
  const body = parse(update_schema, req.body);
  assert_unique_name(node.parent_id as number, body.name, id);
  run("UPDATE nodes SET name = ?, description = ?, updated_at = ? WHERE id = ?", body.name, body.description, now_iso(), id);
  log_activity(user.id, "node_update", "node", id, body.name);
  res.json({ node: get_one<NodeRow>("SELECT * FROM nodes WHERE id = ?", id) });
});

nodes_router.delete("/nodes/:id", require_role("admin", "teacher"), (req, res) => {
  const user = req.user as AuthUser;
  const id = int_param(req, "id");
  const node = assert_found(get_one<NodeRow>("SELECT * FROM nodes WHERE id = ?", id));
  if (node.kind === "all_subjects") throw forbidden("The Root Item Cannot Be Deleted.");
  if (!can_manage(user, node.created_by)) throw forbidden("Only The Creator Or An Admin Can Delete This Item.");
  const counts = get_one<{ total: number; foreign_count: number }>(
    `WITH RECURSIVE down(id) AS (
       SELECT id FROM nodes WHERE id = ?
       UNION ALL SELECT n.id FROM nodes n JOIN down d ON n.parent_id = d.id
     ) SELECT COUNT(*) AS total,
       SUM(CASE WHEN created_by IS NULL OR created_by != ? THEN 1 ELSE 0 END) AS foreign_count
       FROM nodes WHERE id IN (SELECT id FROM down)`,
    id,
    user.id,
  );
  if (user.role === "teacher" && (counts?.foreign_count ?? 0) > 0)
    throw forbidden("This Item Contains Items Created By Other Users.");
  run("DELETE FROM nodes WHERE id = ?", id);
  log_activity(user.id, "node_delete", "node", id, `${node.kind}: ${node.name} (${counts?.total ?? 1} items)`);
  res.json({ ok: true, removed: counts?.total ?? 1 });
});
