import { Router } from "express";
import { get_all } from "../db/connection.js";
import { is_staff, require_auth } from "../middleware/auth.js";
import { node_path } from "../services/quiz_service.js";
import type { AuthUser } from "../types.js";
import { like, text_query } from "../utils/helpers.js";

export const search_router = Router();

search_router.get("/search", require_auth, (req, res) => {
  const user = req.user as AuthUser;
  const term = text_query(req, "q");
  if (term.length < 2) {
    res.json({ nodes: [], questions: [] });
    return;
  }
  const hide = user.role === "student" ? "AND (n.kind != 'quiz_file' OR q.status = 'published')" : "";
  const nodes = get_all<{ id: number; name: string; kind: string }>(
    `SELECT n.id, n.name, n.kind FROM nodes n LEFT JOIN quizzes q ON q.node_id = n.id
     WHERE n.kind != 'all_subjects' AND (n.name LIKE ? ESCAPE '\\' OR n.description LIKE ? ESCAPE '\\') ${hide}
     ORDER BY n.name COLLATE NOCASE LIMIT 15`,
    like(term),
    like(term),
  ).map((row) => ({
    ...row,
    path: node_path(row.id)
      .filter((item) => item.kind !== "all_subjects" && item.id !== row.id)
      .map((item) => item.name),
  }));
  const questions = is_staff(user)
    ? get_all(
        `SELECT qs.id, qs.type, qs.prompt, n.id AS quiz_id, n.name AS quiz_name
         FROM questions qs JOIN nodes n ON n.id = qs.quiz_id
         WHERE qs.prompt LIKE ? ESCAPE '\\' ORDER BY qs.id DESC LIMIT 15`,
        like(term),
      )
    : [];
  res.json({ nodes, questions });
});
