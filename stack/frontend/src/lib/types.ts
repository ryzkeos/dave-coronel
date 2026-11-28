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

interface Totals {
  course_count: number;
  total_units: number;
}

export type ProgramListItem = Program & Totals;
export type YearLevelListItem = YearLevel & Totals;
export type SemesterListItem = Semester & Totals;

export interface ProgramDetail {
  program: Program;
  year_levels: YearLevelListItem[];
}

export interface YearLevelDetail {
  year_level: YearLevel;
  program: Program;
  semesters: SemesterListItem[];
}

export interface SemesterDetail {
  semester: Semester;
  year_level: YearLevel;
  program: Program;
  courses: Course[];
}

export interface CourseDetail {
  course: Course;
  semester: Semester;
  year_level: YearLevel;
  program: Program;
  semesters: (Semester & { level: number })[];
  classmates: Course[];
}

export interface SearchCourse {
  id: string;
  code: string;
  title: string;
  units: number;
  program_code: string;
  level: number;
  term: number;
}

export interface SearchResults {
  query: string;
  programs: Program[];
  courses: SearchCourse[];
}

export type SearchType = 'programs' | 'courses';

export type UserRole = 'admin' | 'user';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  avatar_url: string;
  role: UserRole;
  created_at: string;
}
