import type { AttemptResult, AttemptSession, AnswerValue, FullQuestion, Quiz, QuizDetail, QuestionPayload } from "@/types";
import { api } from "./api_client";

export interface QuizSettingsPayload {
  instructions: string;
  duration_minutes: number | null;
  passing_percent: number;
  max_attempts: number;
  shuffle_questions: boolean;
  show_answers: boolean;
  open_at: string | null;
  close_at: string | null;
}

export type AnswerMap = Record<number, AnswerValue>;

const to_list = (answers: AnswerMap) =>
  Object.entries(answers).map(([question_id, value]) => ({
    question_id: Number(question_id),
    option_id: value.option_id ?? null,
    text: value.text ?? null,
  }));

export const quiz_service = {
  detail: (id: number, signal?: AbortSignal) => api<QuizDetail>(`/quizzes/${id}`, { signal }),
  update: (id: number, body: Partial<QuizSettingsPayload> & { status?: "draft" | "published" }) =>
    api<{ quiz: Quiz }>(`/quizzes/${id}`, { method: "PATCH", body }),
  add_question: (quiz_id: number, body: QuestionPayload) =>
    api<{ question: FullQuestion }>(`/quizzes/${quiz_id}/questions`, { method: "POST", body }),
  edit_question: (id: number, body: QuestionPayload) =>
    api<{ question: FullQuestion }>(`/questions/${id}`, { method: "PATCH", body }),
  remove_question: (id: number) => api<{ ok: true }>(`/questions/${id}`, { method: "DELETE" }),
  start: (quiz_id: number) => api<{ session: AttemptSession }>(`/quizzes/${quiz_id}/attempts`, { method: "POST" }),
  save_progress: (attempt_id: number, answers: AnswerMap) =>
    api<{ ok: true }>(`/attempts/${attempt_id}/answers`, { method: "PUT", body: { answers: to_list(answers) } }),
  submit: (attempt_id: number, answers: AnswerMap) =>
    api<{ result: AttemptResult }>(`/attempts/${attempt_id}/submit`, { method: "POST", body: { answers: to_list(answers) } }),
};
