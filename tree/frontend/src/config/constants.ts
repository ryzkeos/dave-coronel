import type { NodeKind, QuestionType, Role } from "@/types";

export const APP_NAME = "Exam Tree";
export const APP_TAGLINE = "Quizzes and Exams by Subject";

export const NODE_KIND_LABEL: Record<NodeKind, string> = {
  all_subjects: "All Subjects",
  subject: "Subject",
  category: "Subject Category",
  week: "Week Number",
  topic: "Topic",
  assessment_type: "Assessment Type",
  quiz_file: "Quiz File",
};

export const CHILD_KIND: Record<NodeKind, NodeKind | null> = {
  all_subjects: "subject",
  subject: "category",
  category: "week",
  week: "topic",
  topic: "assessment_type",
  assessment_type: "quiz_file",
  quiz_file: null,
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  teacher: "Teacher",
  student: "Student",
};

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  multiple_choice: "Multiple Choice",
  true_false: "True or False",
  identification: "Identification",
};

export const PAGE_SIZE = 15;
export const MAX_CHOICES = 6;
export const MAX_ACCEPTED_ANSWERS = 5;

export const ACTION_LABEL: Record<string, string> = {
  login: "Log In",
  logout: "Log Out",
  signup: "Sign Up",
  node_create: "Item Added",
  node_update: "Item Edited",
  node_delete: "Item Deleted",
  quiz_publish: "Quiz Published",
  quiz_unpublish: "Quiz Unpublished",
  quiz_update: "Quiz Settings Updated",
  question_create: "Question Added",
  question_update: "Question Edited",
  question_delete: "Question Deleted",
  attempt_start: "Attempt Started",
  attempt_submit: "Attempt Submitted",
  user_create: "User Added",
  user_update: "User Updated",
  profile_update: "Profile Updated",
  password_change: "Password Changed",
  avatar_update: "Photo Changed",
  avatar_remove: "Photo Removed",
};

export const action_label = (action: string) => ACTION_LABEL[action] ?? action.replace(/_/g, " ");
