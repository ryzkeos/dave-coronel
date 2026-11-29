export const ROLES = ["admin", "teacher", "student"] as const;
export type Role = (typeof ROLES)[number];

export const NODE_KINDS = [
  "all_subjects",
  "subject",
  "category",
  "week",
  "topic",
  "assessment_type",
  "quiz_file",
] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const CHILD_KIND: Record<NodeKind, NodeKind | null> = {
  all_subjects: "subject",
  subject: "category",
  category: "week",
  week: "topic",
  topic: "assessment_type",
  assessment_type: "quiz_file",
  quiz_file: null,
};

export const QUESTION_TYPES = ["multiple_choice", "true_false", "identification"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export interface AuthUser {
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

export interface NodeRow {
  id: number;
  parent_id: number | null;
  kind: NodeKind;
  name: string;
  description: string | null;
  position: number;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}
