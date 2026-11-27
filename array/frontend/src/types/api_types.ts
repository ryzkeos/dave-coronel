export type WeekStart = "monday" | "sunday";
export type TaskPriority = "low" | "medium" | "high";

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  week_start: WeekStart;
  created_at: string;
  /** changes when the profile picture changes, null when there is none */
  avatar_version: string | null;
}

export interface Task {
  id: number;
  /** a plain calendar date, "2099-03-10" */
  task_date: string;
  title: string;
  notes: string;
  /** "09:30" in 24 hour form, or null for an all day task */
  start_time: string | null;
  priority: TaskPriority;
  done: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaskInput {
  task_date: string;
  title: string;
  notes: string;
  start_time: string | null;
  priority: TaskPriority;
}

export interface FieldError {
  field: string;
  message: string;
}
