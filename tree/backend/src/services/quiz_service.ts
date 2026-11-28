import { db, get_all, get_one, run } from "../db/connection.js";
import { now_iso } from "../utils/helpers.js";
import { load_questions, to_public, type FullQuestion } from "./question_service.js";

export interface QuizRow {
  node_id: number;
  name: string;
  description: string | null;
  created_by: number | null;
  owner_name: string;
  instructions: string | null;
  duration_minutes: number | null;
  passing_percent: number;
  max_attempts: number;
  shuffle_questions: number;
  show_answers: number;
  status: "draft" | "published";
  open_at: string | null;
  close_at: string | null;
  published_at: string | null;
  updated_at: string;
  question_count: number;
  total_points: number;
}

export interface AttemptRow {
  id: number;
  quiz_id: number;
  user_id: number;
  status: "in_progress" | "submitted";
  started_at: string;
  deadline_at: string | null;
  submitted_at: string | null;
  score: number | null;
  total_points: number | null;
  percent: number | null;
  passed: number | null;
  timed_out: number;
  question_order: string | null;
}

export interface AnswerInput {
  question_id: number;
  option_id?: number | null;
  text?: string | null;
}

export function get_quiz(node_id: number): QuizRow | undefined {
  return get_one<QuizRow>(
    `SELECT n.id AS node_id, n.name, n.description, n.created_by,
       TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')) AS owner_name,
       q.instructions, q.duration_minutes, q.passing_percent, q.max_attempts, q.shuffle_questions,
       q.show_answers, q.status, q.open_at, q.close_at, q.published_at, q.updated_at,
       (SELECT COUNT(*) FROM questions WHERE quiz_id = q.node_id) AS question_count,
       (SELECT COALESCE(SUM(points), 0) FROM questions WHERE quiz_id = q.node_id) AS total_points
     FROM quizzes q JOIN nodes n ON n.id = q.node_id LEFT JOIN users u ON u.id = n.created_by
     WHERE q.node_id = ?`,
    node_id,
  );
}

export function quiz_json(quiz: QuizRow) {
  return {
    ...quiz,
    shuffle_questions: quiz.shuffle_questions === 1,
    show_answers: quiz.show_answers === 1,
  };
}

export function node_path(node_id: number) {
  return get_all<{ id: number; name: string; kind: string }>(
    `WITH RECURSIVE up(id, parent_id, name, kind, depth) AS (
       SELECT id, parent_id, name, kind, 0 FROM nodes WHERE id = ?
       UNION ALL
       SELECT n.id, n.parent_id, n.name, n.kind, up.depth + 1 FROM nodes n JOIN up ON n.id = up.parent_id
     ) SELECT id, name, kind FROM up ORDER BY depth DESC`,
    node_id,
  );
}

export function get_attempt(id: number): AttemptRow | undefined {
  return get_one<AttemptRow>("SELECT * FROM attempts WHERE id = ?", id);
}

export function availability(quiz: QuizRow, user_id: number) {
  const used = get_one<{ c: number }>(
    "SELECT COUNT(*) AS c FROM attempts WHERE quiz_id = ? AND user_id = ? AND status = 'submitted'",
    quiz.node_id,
    user_id,
  )?.c ?? 0;
  const best = get_one<{ b: number | null }>(
    "SELECT MAX(percent) AS b FROM attempts WHERE quiz_id = ? AND user_id = ? AND status = 'submitted'",
    quiz.node_id,
    user_id,
  )?.b ?? null;
  const open = get_one<{ id: number }>(
    "SELECT id FROM attempts WHERE quiz_id = ? AND user_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1",
    quiz.node_id,
    user_id,
  );
  let reason: string | null = null;
  const now = now_iso();
  if (quiz.status !== "published") reason = "This Quiz Is Not Published.";
  else if (quiz.question_count === 0) reason = "This Quiz Has No Questions.";
  else if (!open && quiz.open_at && quiz.open_at > now) reason = "This Quiz Has Not Opened Yet.";
  else if (!open && quiz.close_at && quiz.close_at < now) reason = "This Quiz Is Closed.";
  else if (!open && quiz.max_attempts > 0 && used >= quiz.max_attempts) reason = "No Attempts Are Left.";
  return {
    can_attempt: reason === null,
    reason,
    attempts_used: used,
    best_percent: best,
    in_progress_id: open?.id ?? null,
  };
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function grade_question(question: FullQuestion, answer?: AnswerInput) {
  if (!answer) return { correct: false, label: null as string | null, option_id: null as number | null };
  if (question.type === "identification") {
    const given = (answer.text ?? "").trim();
    const correct = given !== "" && question.accepted_answers.some((item) => normalize(item) === normalize(given));
    return { correct, label: given || null, option_id: null };
  }
  const option = question.options.find((item) => item.id === answer.option_id);
  return { correct: option?.is_correct === true, label: option?.label ?? null, option_id: option?.id ?? null };
}

function ordered_questions(attempt: AttemptRow): FullQuestion[] {
  const all = load_questions(attempt.quiz_id);
  if (!attempt.question_order) return all;
  const order = JSON.parse(attempt.question_order) as number[];
  return order.map((id) => all.find((question) => question.id === id)).filter((q): q is FullQuestion => !!q);
}

export function saved_answers(attempt_id: number): AnswerInput[] {
  return get_all<{ question_id: number; option_id: number | null; answer_text: string | null }>(
    "SELECT question_id, option_id, answer_text FROM attempt_answers WHERE attempt_id = ?",
    attempt_id,
  ).map((row) => ({ question_id: row.question_id, option_id: row.option_id, text: row.answer_text }));
}

export const save_progress = db.transaction((attempt: AttemptRow, answers: AnswerInput[]) => {
  const valid = new Set(ordered_questions(attempt).map((question) => question.id));
  for (const answer of answers) {
    if (!valid.has(answer.question_id)) continue;
    run(
      `INSERT INTO attempt_answers (attempt_id, question_id, option_id, answer_text) VALUES (?, ?, ?, ?)
       ON CONFLICT (attempt_id, question_id) DO UPDATE SET option_id = excluded.option_id, answer_text = excluded.answer_text`,
      attempt.id,
      answer.question_id,
      answer.option_id ?? null,
      answer.text ?? null,
    );
  }
});

export const submit_attempt = db.transaction((attempt: AttemptRow, quiz: QuizRow, answers: AnswerInput[], timed_out: boolean) => {
  const questions = ordered_questions(attempt);
  const by_question = new Map(answers.map((answer) => [answer.question_id, answer]));
  let score = 0;
  let total = 0;
  for (const question of questions) {
    const result = grade_question(question, by_question.get(question.id));
    const awarded = result.correct ? question.points : 0;
    score += awarded;
    total += question.points;
    run(
      `INSERT INTO attempt_answers (attempt_id, question_id, option_id, answer_text, is_correct, points_awarded)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (attempt_id, question_id) DO UPDATE SET option_id = excluded.option_id,
         answer_text = excluded.answer_text, is_correct = excluded.is_correct, points_awarded = excluded.points_awarded`,
      attempt.id,
      question.id,
      result.option_id,
      result.label,
      result.correct ? 1 : 0,
      awarded,
    );
  }
  const percent = total > 0 ? Math.round((score / total) * 1000) / 10 : 0;
  run(
    `UPDATE attempts SET status = 'submitted', submitted_at = ?, score = ?, total_points = ?, percent = ?,
       passed = ?, timed_out = ? WHERE id = ?`,
    now_iso(),
    score,
    total,
    percent,
    percent >= quiz.passing_percent ? 1 : 0,
    timed_out ? 1 : 0,
    attempt.id,
  );
});

export function finalize_if_overdue(attempt: AttemptRow, quiz: QuizRow): AttemptRow {
  if (attempt.status === "in_progress" && attempt.deadline_at && attempt.deadline_at < now_iso()) {
    submit_attempt(attempt, quiz, saved_answers(attempt.id), true);
    return get_attempt(attempt.id) as AttemptRow;
  }
  return attempt;
}

export function start_attempt(quiz: QuizRow, user_id: number): AttemptRow {
  const questions = load_questions(quiz.node_id);
  const ids = questions.map((question) => question.id);
  if (quiz.shuffle_questions === 1) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j] as number, ids[i] as number];
    }
  }
  const started = new Date();
  const deadline = quiz.duration_minutes ? new Date(started.getTime() + quiz.duration_minutes * 60000) : null;
  const result = run(
    "INSERT INTO attempts (quiz_id, user_id, status, started_at, deadline_at, question_order) VALUES (?, ?, 'in_progress', ?, ?, ?)",
    quiz.node_id,
    user_id,
    started.toISOString(),
    deadline ? deadline.toISOString() : null,
    JSON.stringify(ids),
  );
  return get_attempt(Number(result.lastInsertRowid)) as AttemptRow;
}

export function attempt_session(attempt: AttemptRow, quiz: QuizRow) {
  return {
    id: attempt.id,
    quiz_id: quiz.node_id,
    quiz_name: quiz.name,
    instructions: quiz.instructions,
    status: attempt.status,
    started_at: attempt.started_at,
    deadline_at: attempt.deadline_at,
    duration_minutes: quiz.duration_minutes,
    questions: ordered_questions(attempt).map(to_public),
    answers: saved_answers(attempt.id),
  };
}

export function attempt_result(attempt: AttemptRow, quiz: QuizRow, reveal: boolean) {
  const rows = get_all<{
    question_id: number;
    answer_text: string | null;
    is_correct: number | null;
    points_awarded: number | null;
  }>("SELECT question_id, answer_text, is_correct, points_awarded FROM attempt_answers WHERE attempt_id = ?", attempt.id);
  const review = ordered_questions(attempt).map((question) => {
    const row = rows.find((item) => item.question_id === question.id);
    const correct_labels =
      question.type === "identification"
        ? question.accepted_answers
        : question.options.filter((option) => option.is_correct).map((option) => option.label);
    return {
      id: question.id,
      type: question.type,
      prompt: question.prompt,
      points: question.points,
      points_awarded: row?.points_awarded ?? 0,
      is_correct: row?.is_correct === 1,
      your_answer: row?.answer_text ?? null,
      correct_answer: reveal ? correct_labels.join(" / ") : null,
      explanation: reveal ? question.explanation : null,
    };
  });
  return {
    id: attempt.id,
    quiz_id: quiz.node_id,
    quiz_name: quiz.name,
    status: attempt.status,
    started_at: attempt.started_at,
    submitted_at: attempt.submitted_at,
    score: attempt.score ?? 0,
    total_points: attempt.total_points ?? 0,
    percent: attempt.percent ?? 0,
    passed: attempt.passed === 1,
    passing_percent: quiz.passing_percent,
    timed_out: attempt.timed_out === 1,
    answers_hidden: !reveal,
    review,
  };
}
