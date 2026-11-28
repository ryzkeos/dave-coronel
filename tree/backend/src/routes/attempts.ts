import { Router } from "express";
import { z } from "zod";
import { get_all, get_one } from "../db/connection.js";
import { can_manage, is_staff, require_auth } from "../middleware/auth.js";
import {
  attempt_result,
  attempt_session,
  availability,
  finalize_if_overdue,
  get_attempt,
  get_quiz,
  save_progress,
  saved_answers,
  start_attempt,
  submit_attempt,
  type AttemptRow,
} from "../services/quiz_service.js";
import type { AuthUser } from "../types.js";
import { log_activity } from "../utils/activity.js";
import { AppError, forbidden } from "../utils/errors.js";
import { assert_found, int_param, now_iso, page_params } from "../utils/helpers.js";
import { parse } from "../utils/validate.js";

export const attempts_router = Router();

const answers_schema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.number().int(),
        option_id: z.number().int().nullish(),
        text: z.string().max(500, "Answer must be 500 characters or less.").nullish(),
      }),
    )
    .max(200),
});

function load_own_attempt(req: { user?: AuthUser; params: Record<string, string | string[] | undefined> }, id: number) {
  const user = req.user as AuthUser;
  const attempt = assert_found(get_attempt(id), "Attempt");
  if (attempt.user_id !== user.id) throw forbidden();
  const quiz = assert_found(get_quiz(attempt.quiz_id), "Quiz");
  return { attempt, quiz, user };
}

attempts_router.post("/quizzes/:id/attempts", require_auth, (req, res) => {
  const user = req.user as AuthUser;
  const quiz = assert_found(get_quiz(int_param(req, "id")), "Quiz");
  const existing = get_one<AttemptRow>(
    "SELECT * FROM attempts WHERE quiz_id = ? AND user_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1",
    quiz.node_id,
    user.id,
  );
  if (existing) {
    const current = finalize_if_overdue(existing, quiz);
    if (current.status === "in_progress") {
      res.json({ session: attempt_session(current, quiz) });
      return;
    }
  }
  const state = availability(quiz, user.id);
  if (!state.can_attempt) throw new AppError(409, "cannot_attempt", state.reason ?? "You Cannot Start This Quiz.");
  const attempt = start_attempt(quiz, user.id);
  log_activity(user.id, "attempt_start", "attempt", attempt.id, quiz.name);
  res.status(201).json({ session: attempt_session(attempt, quiz) });
});

attempts_router.get("/attempts/:id", require_auth, (req, res) => {
  const user = req.user as AuthUser;
  let attempt = assert_found(get_attempt(int_param(req, "id")), "Attempt");
  const quiz = assert_found(get_quiz(attempt.quiz_id), "Quiz");
  const owner = attempt.user_id === user.id;
  const manager = is_staff(user) && can_manage(user, quiz.created_by);
  if (!owner && !manager) throw forbidden();
  if (owner) attempt = finalize_if_overdue(attempt, quiz);
  if (attempt.status === "in_progress") {
    if (!owner) throw new AppError(409, "not_submitted", "This Attempt Is Not Submitted Yet.");
    res.json({ mode: "session", session: attempt_session(attempt, quiz) });
    return;
  }
  const student = get_one<{ first_name: string; last_name: string }>(
    "SELECT first_name, last_name FROM users WHERE id = ?",
    attempt.user_id,
  );
  res.json({
    mode: "result",
    taker: student ? `${student.first_name} ${student.last_name}` : null,
    result: attempt_result(attempt, quiz, quiz.show_answers === 1 || manager),
  });
});

attempts_router.put("/attempts/:id/answers", require_auth, (req, res) => {
  const { attempt, quiz } = load_own_attempt(req, int_param(req, "id"));
  if (attempt.status !== "in_progress") throw new AppError(409, "already_submitted", "This Attempt Was Already Submitted.");
  const current = finalize_if_overdue(attempt, quiz);
  if (current.status !== "in_progress")
    throw new AppError(409, "time_up", "Time Is Up. Your Saved Answers Were Submitted.");
  const body = parse(answers_schema, req.body);
  save_progress(attempt, body.answers);
  res.json({ ok: true });
});

attempts_router.post("/attempts/:id/submit", require_auth, (req, res) => {
  const { attempt, quiz, user } = load_own_attempt(req, int_param(req, "id"));
  if (attempt.status !== "in_progress") throw new AppError(409, "already_submitted", "This Attempt Was Already Submitted.");
  const body = parse(answers_schema, req.body);
  const late = !!attempt.deadline_at && now_iso() > new Date(new Date(attempt.deadline_at).getTime() + 30000).toISOString();
  const timed_out = !!attempt.deadline_at && now_iso() > attempt.deadline_at;
  submit_attempt(attempt, quiz, late ? saved_answers(attempt.id) : body.answers, timed_out);
  log_activity(user.id, "attempt_submit", "attempt", attempt.id, quiz.name);
  const saved = assert_found(get_attempt(attempt.id));
  res.json({ result: attempt_result(saved, quiz, quiz.show_answers === 1) });
});

attempts_router.get("/attempts", require_auth, (req, res) => {
  const user = req.user as AuthUser;
  const { page, size, offset } = page_params(req, 15);
  const quiz_id = Number(req.query.quiz_id) || null;
  const manage = is_staff(user) && req.query.scope !== "mine";
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (manage) {
    clauses.push("a.status = 'submitted'");
    if (user.role === "teacher") {
      clauses.push("n.created_by = ?");
      params.push(user.id);
    }
  } else {
    clauses.push("a.user_id = ?");
    params.push(user.id);
  }
  if (quiz_id) {
    clauses.push("a.quiz_id = ?");
    params.push(quiz_id);
  }
  const where = `WHERE ${clauses.join(" AND ")}`;
  const from = "FROM attempts a JOIN nodes n ON n.id = a.quiz_id JOIN users u ON u.id = a.user_id";
  const total = get_one<{ c: number }>(`SELECT COUNT(*) AS c ${from} ${where}`, ...params)?.c ?? 0;
  const items = get_all(
    `SELECT a.id, a.quiz_id, n.name AS quiz_name, a.status, a.started_at, a.submitted_at, a.score, a.total_points,
       a.percent, a.passed, a.timed_out, u.first_name, u.last_name, u.email
     ${from} ${where} ORDER BY COALESCE(a.submitted_at, a.started_at) DESC LIMIT ? OFFSET ?`,
    ...params,
    size,
    offset,
  );
  res.json({ items, total, page, size, scope: manage ? "manage" : "mine" });
});
