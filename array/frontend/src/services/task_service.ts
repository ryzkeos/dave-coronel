import type { Task, TaskInput } from "../types/api_types";
import { api } from "./api_service";

export interface TaskQuery {
  from?: string;
  to?: string;
  done?: boolean;
}

/** the query string is built in a fixed order (from, to, done), so tests can mock it exactly. */
export function task_query_string(query: TaskQuery): string {
  const parts: string[] = [];
  if (query.from) parts.push(`from=${query.from}`);
  if (query.to) parts.push(`to=${query.to}`);
  if (query.done !== undefined) parts.push(`done=${query.done}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

export const task_service = {
  list: (query: TaskQuery = {}) => api.get<Task[]>(`/tasks${task_query_string(query)}`),
  create: (input: TaskInput) => api.post<Task>("/tasks", input),
  update: (id: number, changes: Partial<TaskInput & { done: boolean }>) => api.patch<Task>(`/tasks/${id}`, changes),
  remove: (id: number) => api.delete<{ deleted: boolean }>(`/tasks/${id}`),
};
