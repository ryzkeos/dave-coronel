import type { QuestionInput } from "../../services/question_service.js";

export const mc = (prompt: string, choices: string[], correct: number, points = 1, explanation: string | null = null): QuestionInput => ({
  type: "multiple_choice",
  prompt,
  explanation,
  points,
  options: choices.map((label, index) => ({ label, is_correct: index === correct })),
});

export const tf = (prompt: string, answer: boolean, explanation: string | null = null, points = 1): QuestionInput => ({
  type: "true_false",
  prompt,
  explanation,
  points,
  tf_answer: answer,
});

export const ident = (prompt: string, answers: string[], explanation: string | null = null, points = 1): QuestionInput => ({
  type: "identification",
  prompt,
  explanation,
  points,
  accepted_answers: answers,
});

export interface QuizSeed {
  name: string;
  description: string;
  instructions: string;
  duration_minutes?: number;
  passing_percent?: number;
  max_attempts?: number;
  shuffle_questions?: boolean;
  show_answers?: boolean;
  status: "draft" | "published";
  open_in_days?: number;
  close_in_days?: number;
  questions: QuestionInput[];
}

export interface TypeSeed {
  name: string;
  quizzes: QuizSeed[];
}

export interface TopicSeed {
  name: string;
  description: string;
  types: TypeSeed[];
}

export interface WeekSeed {
  name: string;
  topics: TopicSeed[];
}

export interface CategorySeed {
  name: string;
  description: string;
  weeks: WeekSeed[];
}

export interface SubjectSeed {
  name: string;
  description: string;
  owner: "maria" | "daniel";
  categories: CategorySeed[];
}
