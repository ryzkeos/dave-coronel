import { Router } from "express";
import type { AppContext } from "../../core/app_context.js";
import { not_found_error } from "../../core/errors/app_error.js";
import { create_task_schema, task_id_schema, task_query_schema, update_task_schema } from "./task_schemas.js";
import { delete_task, find_task, insert_task, list_tasks, update_task } from "./task_repository.js";

const user_id_of = (req: { user?: { id: number } }) => (req.user as { id: number }).id;

export function create_task_router(context: AppContext): Router {
  const { db } = context;
  const router = Router();

  // every filter is optional. with none, it returns the newest 500 tasks of the user.
  router.get("/", (req, res) => {
    const query = task_query_schema.parse(req.query);
    const { tasks, total } = list_tasks(db, user_id_of(req), {
      from: query.from,
      to: query.to,
      done: query.done === undefined ? undefined : query.done === "true",
      q: query.q || undefined,
      limit: query.limit,
    });
    res.json({ data: tasks, meta: { total } });
  });

  router.post("/", (req, res) => {
    const input = create_task_schema.parse(req.body);
    res.status(201).json({ data: insert_task(db, user_id_of(req), input) });
  });

  router.get("/:id", (req, res) => {
    const { id } = task_id_schema.parse(req.params);
    const task = find_task(db, user_id_of(req), id);
    if (!task) throw not_found_error("Task Not Found");
    res.json({ data: task });
  });

  router.patch("/:id", (req, res) => {
    const { id } = task_id_schema.parse(req.params);
    const changes = update_task_schema.parse(req.body);
    const task = update_task(db, user_id_of(req), id, changes);
    if (!task) throw not_found_error("Task Not Found");
    res.json({ data: task });
  });

  router.delete("/:id", (req, res) => {
    const { id } = task_id_schema.parse(req.params);
    if (!delete_task(db, user_id_of(req), id)) throw not_found_error("Task Not Found");
    res.json({ data: { deleted: true } });
  });

  return router;
}
