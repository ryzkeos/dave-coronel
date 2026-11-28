import { z } from "zod";
import { db, get_all, get_one, run } from "../db/connection.js";
import { QUESTION_TYPES, type QuestionType } from "../types.js";
import { now_iso } from "../utils/helpers.js";
import { optional_text, text } from "../utils/validate.js";

export const question_schema = z
  .object({
    type: z.enum(QUESTION_TYPES, "Choose a question type."),
    prompt: text("Question", 1000),
    explanation: optional_text("Explanation", 1000),
    points: z
      .number("Points are required.")
      .int("Points must be a whole number.")
      .min(1, "Points must be at least 1.")
      .max(100, "Points must be 100 or less."),
    options: z
      .array(z.object({ label: text("Choice", 200), is_correct: z.boolean() }))
      .max(6, "Use 6 choices or fewer.")
      .optional(),
    tf_answer: z.boolean().optional(),
    accepted_answers: z
      .array(z.string().trim().min(1, "Answer is required.").max(200, "Answer must be 200 characters or less."))
      .max(5, "Use 5 accepted answers or fewer.")
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "multiple_choice") {
      const options = value.options ?? [];
      if (options.length < 2) ctx.addIssue({ code: "custom", path: ["options"], message: "Add at least 2 choices." });
      else if (options.filter((option) => option.is_correct).length !== 1)
        ctx.addIssue({ code: "custom", path: ["options"], message: "Mark exactly 1 correct choice." });
      else if (new Set(options.map((option) => option.label.toLowerCase())).size !== options.length)
        ctx.addIssue({ code: "custom", path: ["options"], message: "Choices must be different from each other." });
    }
    if (value.type === "true_false" && typeof value.tf_answer !== "boolean")
      ctx.addIssue({ code: "custom", path: ["tf_answer"], message: "Choose true or false." });
    if (value.type === "identification" && (value.accepted_answers ?? []).length < 1)
      ctx.addIssue({ code: "custom", path: ["accepted_answers"], message: "Add at least 1 accepted answer." });
  });

export type QuestionInput = z.infer<typeof question_schema>;

export interface FullQuestion {
  id: number;
  type: QuestionType;
  prompt: string;
  explanation: string | null;
  points: number;
  position: number;
  options: { id: number; label: string; is_correct: boolean }[];
  accepted_answers: string[];
}

export interface PublicQuestion {
  id: number;
  type: QuestionType;
  prompt: string;
  points: number;
  options: { id: number; label: string }[];
}

interface QuestionRow {
  id: number;
  type: QuestionType;
  prompt: string;
  explanation: string | null;
  points: number;
  position: number;
  accepted_answers: string | null;
}

interface OptionRow {
  id: number;
  question_id: number;
  label: string;
  is_correct: number;
}

export function load_questions(quiz_id: number): FullQuestion[] {
  const questions = get_all<QuestionRow>(
    "SELECT id, type, prompt, explanation, points, position, accepted_answers FROM questions WHERE quiz_id = ? ORDER BY position, id",
    quiz_id,
  );
  const options = get_all<OptionRow>(
    `SELECT o.id, o.question_id, o.label, o.is_correct FROM options o
     JOIN questions q ON q.id = o.question_id WHERE q.quiz_id = ? ORDER BY o.position, o.id`,
    quiz_id,
  );
  return questions.map((question) => ({
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    explanation: question.explanation,
    points: question.points,
    position: question.position,
    options: options
      .filter((option) => option.question_id === question.id)
      .map((option) => ({ id: option.id, label: option.label, is_correct: option.is_correct === 1 })),
    accepted_answers: question.accepted_answers ? (JSON.parse(question.accepted_answers) as string[]) : [],
  }));
}

export function to_public(question: FullQuestion): PublicQuestion {
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    points: question.points,
    options: question.options.map((option) => ({ id: option.id, label: option.label })),
  };
}

export const save_question = db.transaction((quiz_id: number, input: QuestionInput, question_id?: number): number => {
  const now = now_iso();
  const accepted =
    input.type === "identification" ? JSON.stringify([...new Set(input.accepted_answers ?? [])]) : null;
  let id = question_id;
  if (id) {
    run(
      "UPDATE questions SET type = ?, prompt = ?, explanation = ?, points = ?, accepted_answers = ?, updated_at = ? WHERE id = ?",
      input.type,
      input.prompt,
      input.explanation,
      input.points,
      accepted,
      now,
      id,
    );
    run("DELETE FROM options WHERE question_id = ?", id);
  } else {
    const next = get_one<{ next: number }>(
      "SELECT COALESCE(MAX(position), 0) + 1 AS next FROM questions WHERE quiz_id = ?",
      quiz_id,
    );
    const result = run(
      `INSERT INTO questions (quiz_id, type, prompt, explanation, points, position, accepted_answers, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      quiz_id,
      input.type,
      input.prompt,
      input.explanation,
      input.points,
      next?.next ?? 1,
      accepted,
      now,
      now,
    );
    id = Number(result.lastInsertRowid);
  }
  const choices =
    input.type === "multiple_choice"
      ? (input.options ?? [])
      : input.type === "true_false"
        ? [
            { label: "True", is_correct: input.tf_answer === true },
            { label: "False", is_correct: input.tf_answer === false },
          ]
        : [];
  choices.forEach((choice, index) =>
    run(
      "INSERT INTO options (question_id, label, is_correct, position) VALUES (?, ?, ?, ?)",
      id,
      choice.label,
      choice.is_correct ? 1 : 0,
      index + 1,
    ),
  );
  return id;
});
