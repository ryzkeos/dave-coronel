import { Router } from "express";
import { get_all, get_one } from "../db/connection.js";
import { is_staff, require_auth } from "../middleware/auth.js";
import type { AuthUser } from "../types.js";

export const dashboard_router = Router();

dashboard_router.get("/dashboard", require_auth, (req, res) => {
  const user = req.user as AuthUser;
  if (!is_staff(user)) {
    const stats = get_one<{ taken: number; average: number | null; passed: number }>(
      `SELECT COUNT(*) AS taken, AVG(percent) AS average, COALESCE(SUM(passed), 0) AS passed
       FROM attempts WHERE user_id = ? AND status = 'submitted'`,
      user.id,
    );
    const available = get_one<{ c: number }>("SELECT COUNT(*) AS c FROM quizzes WHERE status = 'published'")?.c ?? 0;
    const in_progress = get_all(
      `SELECT a.id, a.quiz_id, n.name AS quiz_name, a.started_at, a.deadline_at
       FROM attempts a JOIN nodes n ON n.id = a.quiz_id WHERE a.user_id = ? AND a.status = 'in_progress' ORDER BY a.id DESC`,
      user.id,
    );
    const recent = get_all(
      `SELECT a.id, a.quiz_id, n.name AS quiz_name, a.submitted_at, a.score, a.total_points, a.percent, a.passed
       FROM attempts a JOIN nodes n ON n.id = a.quiz_id WHERE a.user_id = ? AND a.status = 'submitted'
       ORDER BY a.submitted_at DESC LIMIT 5`,
      user.id,
    );
    res.json({
      role: user.role,
      stats: { available_quizzes: available, attempts_taken: stats?.taken ?? 0, average_percent: stats?.average ?? null, passed: stats?.passed ?? 0 },
      in_progress,
      recent_attempts: recent,
    });
    return;
  }
  const owner = user.role === "admin" ? "" : "AND n.created_by = ?";
  const owner_params = user.role === "admin" ? [] : [user.id];
  const quizzes = get_one<{ total: number; published: number; draft: number }>(
    `SELECT COUNT(*) AS total, COALESCE(SUM(q.status = 'published'), 0) AS published, COALESCE(SUM(q.status = 'draft'), 0) AS draft
     FROM quizzes q JOIN nodes n ON n.id = q.node_id WHERE 1 = 1 ${owner}`,
    ...owner_params,
  );
  const questions = get_one<{ c: number }>(
    `SELECT COUNT(*) AS c FROM questions qs JOIN nodes n ON n.id = qs.quiz_id WHERE 1 = 1 ${owner}`,
    ...owner_params,
  )?.c ?? 0;
  const attempts = get_one<{ c: number; average: number | null; passed: number }>(
    `SELECT COUNT(*) AS c, AVG(a.percent) AS average, COALESCE(SUM(a.passed), 0) AS passed
     FROM attempts a JOIN nodes n ON n.id = a.quiz_id WHERE a.status = 'submitted' ${owner}`,
    ...owner_params,
  );
  const subjects = get_one<{ c: number }>("SELECT COUNT(*) AS c FROM nodes WHERE kind = 'subject'")?.c ?? 0;
  const students = get_one<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE role = 'student' AND status = 'active'")?.c ?? 0;
  const recent = get_all(
    `SELECT a.id, a.quiz_id, n.name AS quiz_name, a.submitted_at, a.percent, a.passed, u.first_name, u.last_name
     FROM attempts a JOIN nodes n ON n.id = a.quiz_id JOIN users u ON u.id = a.user_id
     WHERE a.status = 'submitted' ${owner} ORDER BY a.submitted_at DESC LIMIT 5`,
    ...owner_params,
  );
  const drafts = get_all(
    `SELECT n.id AS quiz_id, n.name AS quiz_name, (SELECT COUNT(*) FROM questions WHERE quiz_id = n.id) AS question_count
     FROM quizzes q JOIN nodes n ON n.id = q.node_id WHERE q.status = 'draft' ${owner} ORDER BY q.updated_at DESC LIMIT 5`,
    ...owner_params,
  );
  const pass_rate = attempts && attempts.c > 0 ? Math.round((attempts.passed / attempts.c) * 1000) / 10 : null;
  res.json({
    role: user.role,
    stats: {
      subjects,
      quizzes: quizzes?.total ?? 0,
      published: quizzes?.published ?? 0,
      drafts: quizzes?.draft ?? 0,
      questions,
      students,
      attempts: attempts?.c ?? 0,
      average_percent: attempts?.average ?? null,
      pass_rate,
    },
    recent_attempts: recent,
    draft_quizzes: drafts,
  });
});
