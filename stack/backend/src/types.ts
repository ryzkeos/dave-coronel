export interface Program {
  id: string;
  code: string;
  name: string;
  description: string;
  image_url: string;
}

export interface YearLevel {
  id: string;
  program_id: string;
  level: number;
  description: string;
}

export interface Semester {
  id: string;
  year_level_id: string;
  term: number;
  description: string;
}

export interface Course {
  id: string;
  semester_id: string;
  code: string;
  title: string;
  units: number;
  lecture_hours: number;
  lab_hours: number;
  prerequisites: string;
  description: string;
  image_url: string;
}

export type UserRole = 'admin' | 'user';

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

export type PublicUser = Omit<User, 'password_hash'>;
