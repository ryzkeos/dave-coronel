import type { AttemptResult, AttemptRow, AttemptSession, LogRow, Page, Role, SearchResult, UserRow } from "@/types";
import { api } from "./api_client";

function query(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  const text = search.toString();
  return text ? `?${text}` : "";
}

export interface DashboardStaff {
  role: "admin" | "teacher";
  stats: {
    subjects: number;
    quizzes: number;
    published: number;
    drafts: number;
    questions: number;
    students: number;
    attempts: number;
    average_percent: number | null;
    pass_rate: number | null;
  };
  recent_attempts: { id: number; quiz_id: number; quiz_name: string; submitted_at: string; percent: number; passed: number; first_name: string; last_name: string }[];
  draft_quizzes: { quiz_id: number; quiz_name: string; question_count: number }[];
}

export interface DashboardStudent {
  role: "student";
  stats: { available_quizzes: number; attempts_taken: number; average_percent: number | null; passed: number };
  in_progress: { id: number; quiz_id: number; quiz_name: string; started_at: string; deadline_at: string | null }[];
  recent_attempts: { id: number; quiz_id: number; quiz_name: string; submitted_at: string; score: number; total_points: number; percent: number; passed: number }[];
}

export const data_service = {
  dashboard: (signal?: AbortSignal) => api<DashboardStaff | DashboardStudent>("/dashboard", { signal }),
  search: (q: string, signal?: AbortSignal) => api<SearchResult>(`/search${query({ q })}`, { signal }),
  attempts: (params: { page: number; size: number; quiz_id?: number | null; scope?: "mine" | "manage" }, signal?: AbortSignal) =>
    api<Page<AttemptRow> & { scope: "mine" | "manage" }>(`/attempts${query(params)}`, { signal }),
  attempt: (id: number, signal?: AbortSignal) =>
    api<{ mode: "session"; session: AttemptSession } | { mode: "result"; taker: string | null; result: AttemptResult }>(`/attempts/${id}`, { signal }),
  users: (params: { page: number; size: number; q?: string; role?: string; status?: string }, signal?: AbortSignal) =>
    api<Page<UserRow>>(`/users${query(params)}`, { signal }),
  create_user: (body: { first_name: string; last_name: string; email: string; id_number: string; role: Role; password: string }) =>
    api<{ user: UserRow }>("/users", { method: "POST", body }),
  update_user: (
    id: number,
    body: { first_name: string; last_name: string; id_number: string; role: Role; status: "active" | "inactive"; password?: string },
  ) => api<{ user: UserRow }>(`/users/${id}`, { method: "PATCH", body }),
  logs: (params: { page: number; size: number; q?: string; action?: string }, signal?: AbortSignal) =>
    api<Page<LogRow> & { actions: string[] }>(`/logs${query(params)}`, { signal }),
};
