import { HttpError } from './http_utils.js';
import { get_course, get_program, get_semester, get_year_level } from './queries.js';
import type { Course, Program, Semester, YearLevel } from './types.js';

export function get_program_or_404(id: string): Program {
  const item = get_program(id);
  if (!item) throw new HttpError(404, 'program not found');
  return item;
}

export function get_year_level_or_404(id: string): YearLevel {
  const item = get_year_level(id);
  if (!item) throw new HttpError(404, 'year level not found');
  return item;
}

export function get_semester_or_404(id: string): Semester {
  const item = get_semester(id);
  if (!item) throw new HttpError(404, 'semester not found');
  return item;
}

export function get_course_or_404(id: string): Course {
  const item = get_course(id);
  if (!item) throw new HttpError(404, 'course not found');
  return item;
}
