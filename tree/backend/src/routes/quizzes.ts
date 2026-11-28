import { Router } from "express";
import { z } from "zod";
import { get_one, run } from "../db/connection.js";
import { can_manage, is_staff, require_auth, require_role } from "../middleware/auth.js";
import { load_questions, question_schema, save_question } from "../services/question_service.js";
import { availability, get_quiz, node_path, quiz_json } from "../services/quiz_service.js";
import type { AuthUser } from "../types.js";
import { log_activity } from "../utils/activity.js";
import { AppError, forbidden } from "../utils/errors.js";
import { assert_found, int_param, now_iso } from "../utils/helpers.js";
import { iso_date, optional_text, parse } from "../utils/validate.js";

export const quizzes_router = Router();

quizzes_router.get("/quizzes/:id", require_auth, (req, res) => {
  const user = req.user as AuthUser;
  const quiz = assert_found(get_quiz(int_param(req, "id")), "Quiz");
  if (!is_staff(user) && quiz.status !== "published") throw assert_found(null, "Quiz");
  res.json({
    quiz: quiz_json(quiz),
    path: node_path(quiz.node_id),
    can_manage: can_manage(user, quiz.created_by),
    availability: availability(quiz, user.id),
    questions: is_staff(user) ? load_questions(quiz.node_id) : null,
  });
});

const settings_schema = z
  .object({
    instructions: optional_text("Instructions", 2000),
    duration_minutes: z
      .number("Duration must be a number.")
      .int("Duration must be a whole number.")
      .min(1, "Duration must be at least 1 minute.")
      .max(600, "Duration must be 600 minutes or less.")
      .nullable(),
    passing_percent: z
      .number("Passing score must be a number.")
      .int("Passing score must be a whole number.")
      .min(1, "Passing score must be at least 1.")
      .max(100, "Passing score must be 100 or less."),
    max_attempts: z
      .number("Attempts must be a number.")
      .int("Attempts must be a whole number.")
      .min(0, "Attempts must be 0 or more.")
      .max(20, "Attempts must be 20 or less."),
    shuffle_questions: z.boolean(),
    show_answers: z.boolean(),
    status: z.enum(["draft", "published"], "Choose a status."),
    open_at: iso_date.nullable(),
    close_at: iso_date.nullable(),
  })
  .partial();

quizzes_router.patch("/quizzes/:id", require_role("admin", "teacher"), (req, res) => {
  const user = req.user as AuthUser;
  const quiz = assert_found(get_quiz(int_param(req, "id")), "Quiz");
  if (!can_manage(user, quiz.created_by)) throw forbidden("Only The Creator Or An Admin Can Edit This Quiz.");
  const body = parse(settings_schema, req.body);
  const next_open = body.open_at !== undefined ? body.open_at : quiz.open_at;
  const next_close = body.close_at !== undefined ? body.close_at : quiz.close_at;
  if (next_open && next_close && next_close <= next_open)
    throw new AppError(422, "validation_failed", "Check The Highlighted Fields And Try Again.", {
      close_at: "Close time must be after the open time.",
    });
  if (body.status === "published" && quiz.question_count === 0)
    throw new AppError(422, "validation_failed", "Check The Highlighted Fields And Try Again.", {
      status: "Add at least 1 question before publishing.",
    });
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    sets.push(`${key} = ?`);
    values.push(typeof value === "boolean" ? (value ? 1 : 0) : value);
  }
  if (body.status === "published" && !quiz.published_at) {
    sets.push("published_at = ?");
    values.push(now_iso());
  }
  if (sets.length > 0) {
    run(`UPDATE quizzes SET ${sets.join(", ")}, updated_at = ? WHERE node_id = ?`, ...values, now_iso(), quiz.node_id);
    log_activity(
      user.id,
      body.status ? (body.status === "published" ? "quiz_publish" : "quiz_unpublish") : "quiz_update",
      "quiz",
      quiz.node_id,
      quiz.name,
    );
  }
  res.json({ quiz: quiz_json(assert_found(get_quiz(quiz.node_id))) });
});

quizzes_router.post("/quizzes/:id/questions", require_role("admin", "teacher"), (req, res) => {
  const user = req.user as AuthUser;
  const quiz = assert_found(get_quiz(int_param(req, "id")), "Quiz");
  if (!can_manage(user, quiz.created_by)) throw forbidden("Only The Creator Or An Admin Can Add Questions.");
  const body = parse(question_schema, req.body);
  const id = save_question(quiz.node_id, body);
  log_activity(user.id, "question_create", "question", id, quiz.name);
  res.status(201).json({ question: load_questions(quiz.node_id).find((question) => question.id === id) });
});

function question_quiz(id: number) {
  const row = assert_found(
    get_one<{ quiz_id: number }>("SELECT quiz_id FROM questions WHERE id = ?", id),
    "Question",
  );
  return assert_found(get_quiz(row.quiz_id), "Quiz");
}

quizzes_router.patch("/questions/:id", require_role("admin", "teacher"), (req, res) => {
  const user = req.user as AuthUser;
  const id = int_param(req, "id");
  const quiz = question_quiz(id);
  if (!can_manage(user, quiz.created_by)) throw forbidden("Only The Creator Or An Admin Can Edit Questions.");
  const body = parse(question_schema, req.body);
  save_question(quiz.node_id, body, id);
  log_activity(user.id, "question_update", "question", id, quiz.name);
  res.json({ question: load_questions(quiz.node_id).find((question) => question.id === id) });
});

quizzes_router.delete("/questions/:id", require_role("admin", "teacher"), (req, res) => {
  const user = req.user as AuthUser;
  const id = int_param(req, "id");
  const quiz = question_quiz(id);
  if (!can_manage(user, quiz.created_by)) throw forbidden("Only The Creator Or An Admin Can Delete Questions.");
  if (quiz.status === "published" && quiz.question_count <= 1)
    throw new AppError(409, "last_question", "A Published Quiz Needs At Least One Question. Unpublish It First.");
  run("DELETE FROM questions WHERE id = ?", id);
  log_activity(user.id, "question_delete", "question", id, quiz.name);
  res.json({ ok: true });
});
