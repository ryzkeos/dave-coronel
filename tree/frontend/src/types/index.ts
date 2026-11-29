export type Role = "admin" | "teacher" | "student";
export type NodeKind = "all_subjects" | "subject" | "category" | "week" | "topic" | "assessment_type" | "quiz_file";
export type QuestionType = "multiple_choice" | "true_false" | "identification";
export type QuizStatus = "draft" | "published";

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  id_number: string | null;
  role: Role;
  status: "active" | "inactive";
  created_at: string;
  last_login_at: string | null;
  avatar_version: string | null;
}

export interface TreeNode {
  id: number;
  parent_id: number | null;
  kind: NodeKind;
  name: string;
  description: string | null;
  position: number;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  quiz_status: QuizStatus | null;
  duration_minutes: number | null;
  open_at: string | null;
  close_at: string | null;
  question_count: number;
  total_points: number;
}

export interface Quiz {
  node_id: number;
  name: string;
  description: string | null;
  created_by: number | null;
  owner_name: string;
  instructions: string | null;
  duration_minutes: number | null;
  passing_percent: number;
  max_attempts: number;
  shuffle_questions: boolean;
  show_answers: boolean;
  status: QuizStatus;
  open_at: string | null;
  close_at: string | null;
  published_at: string | null;
  updated_at: string;
  question_count: number;
  total_points: number;
}

export interface Availability {
  can_attempt: boolean;
  reason: string | null;
  attempts_used: number;
  best_percent: number | null;
  in_progress_id: number | null;
}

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

export interface QuizDetail {
  quiz: Quiz;
  path: { id: number; name: string; kind: NodeKind }[];
  can_manage: boolean;
  availability: Availability;
  questions: FullQuestion[] | null;
}

export interface QuestionPayload {
  type: QuestionType;
  prompt: string;
  explanation: string;
  points: number;
  options?: { label: string; is_correct: boolean }[];
  tf_answer?: boolean;
  accepted_answers?: string[];
}

export interface AttemptSession {
  id: number;
  quiz_id: number;
  quiz_name: string;
  instructions: string | null;
  status: "in_progress";
  started_at: string;
  deadline_at: string | null;
  duration_minutes: number | null;
  questions: {
    id: number;
    type: QuestionType;
    prompt: string;
    points: number;
    options: { id: number; label: string }[];
  }[];
  answers: { question_id: number; option_id: number | null; text: string | null }[];
}

export interface AnswerValue {
  option_id?: number | null;
  text?: string | null;
}

export interface AttemptResult {
  id: number;
  quiz_id: number;
  quiz_name: string;
  submitted_at: string | null;
  started_at: string;
  score: number;
  total_points: number;
  percent: number;
  passed: boolean;
  passing_percent: number;
  timed_out: boolean;
  answers_hidden: boolean;
  review: {
    id: number;
    type: QuestionType;
    prompt: string;
    points: number;
    points_awarded: number;
    is_correct: boolean;
    your_answer: string | null;
    correct_answer: string | null;
    explanation: string | null;
  }[];
}

export interface AttemptRow {
  id: number;
  quiz_id: number;
  quiz_name: string;
  status: "in_progress" | "submitted";
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  total_points: number | null;
  percent: number | null;
  passed: number | null;
  timed_out: number;
  first_name: string;
  last_name: string;
  email: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface UserRow extends User {
  attempts_count: number;
}

export interface LogRow {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  details: string | null;
  created_at: string;
  first_name: string | null;
  last_name: string | null;
  role: Role | null;
}

export interface SearchResult {
  nodes: { id: number; name: string; kind: NodeKind; path: string[] }[];
  questions: { id: number; type: QuestionType; prompt: string; quiz_id: number; quiz_name: string }[];
}
