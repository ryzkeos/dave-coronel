import { db, type Params } from './database.js';
import type { Course, Program, PublicUser, Semester, User, YearLevel } from './types.js';

function all<T>(sql: string, ...params: Params): T[] {
  return db.prepare(sql).all(...params) as unknown as T[];
}

function one<T>(sql: string, ...params: Params): T | undefined {
  return db.prepare(sql).get(...params) as unknown as T | undefined;
}

function exec(sql: string, ...params: Params): void {
  db.prepare(sql).run(...params);
}

const program_cols = 'id, code, name, description, image_url';
const year_cols = 'id, program_id, level, description';
const semester_cols = 'id, year_level_id, term, description';
const course_cols = 'id, semester_id, code, title, units, lecture_hours, lab_hours, prerequisites, description, image_url';

export type ProgramListItem = Program & { course_count: number; total_units: number };
export type YearLevelListItem = YearLevel & { course_count: number; total_units: number };
export type SemesterListItem = Semester & { course_count: number; total_units: number };
export type CourseWithPath = Course & { semester_id: string; term: number; year_level_id: string; level: number; program_id: string };

export function list_programs(): ProgramListItem[] {
  return all(
    `SELECT p.id, p.code, p.name, p.description, p.image_url,
       COUNT(c.id) AS course_count, COALESCE(SUM(c.units), 0) AS total_units
     FROM programs p
     LEFT JOIN year_levels y ON y.program_id = p.id
     LEFT JOIN semesters s ON s.year_level_id = y.id
     LEFT JOIN courses c ON c.semester_id = s.id
     GROUP BY p.id ORDER BY p.code COLLATE NOCASE`,
  );
}

export function get_program(id: string): Program | undefined {
  return one(`SELECT ${program_cols} FROM programs WHERE id = ?`, id);
}

export function find_program_by_code(code: string): Program | undefined {
  return one(`SELECT ${program_cols} FROM programs WHERE code = ?`, code);
}

export function find_program_by_name(name: string): Program | undefined {
  return one(`SELECT ${program_cols} FROM programs WHERE name = ?`, name);
}

export function insert_program(program: Program): void {
  exec('INSERT INTO programs (id, code, name, description, image_url) VALUES (?, ?, ?, ?, ?)', program.id, program.code, program.name, program.description, program.image_url);
}

export function update_program(id: string, fields: Omit<Program, 'id'>): void {
  exec('UPDATE programs SET code = ?, name = ?, description = ?, image_url = ? WHERE id = ?', fields.code, fields.name, fields.description, fields.image_url, id);
}

export function delete_program(id: string): void {
  exec('DELETE FROM programs WHERE id = ?', id);
}

export function list_year_levels(program_id: string): YearLevelListItem[] {
  return all(
    `SELECT y.id, y.program_id, y.level, y.description,
       COUNT(c.id) AS course_count, COALESCE(SUM(c.units), 0) AS total_units
     FROM year_levels y
     LEFT JOIN semesters s ON s.year_level_id = y.id
     LEFT JOIN courses c ON c.semester_id = s.id
     WHERE y.program_id = ? GROUP BY y.id ORDER BY y.level`,
    program_id,
  );
}

export function get_year_level(id: string): YearLevel | undefined {
  return one(`SELECT ${year_cols} FROM year_levels WHERE id = ?`, id);
}

export function find_year_level(program_id: string, level: number): YearLevel | undefined {
  return one(`SELECT ${year_cols} FROM year_levels WHERE program_id = ? AND level = ?`, program_id, level);
}

export function insert_year_level(item: YearLevel): void {
  exec('INSERT INTO year_levels (id, program_id, level, description) VALUES (?, ?, ?, ?)', item.id, item.program_id, item.level, item.description);
}

export function update_year_level(id: string, fields: Omit<YearLevel, 'id' | 'program_id'>): void {
  exec('UPDATE year_levels SET level = ?, description = ? WHERE id = ?', fields.level, fields.description, id);
}

export function delete_year_level(id: string): void {
  exec('DELETE FROM year_levels WHERE id = ?', id);
}

export function list_semesters(year_level_id: string): SemesterListItem[] {
  return all(
    `SELECT s.id, s.year_level_id, s.term, s.description,
       COUNT(c.id) AS course_count, COALESCE(SUM(c.units), 0) AS total_units
     FROM semesters s LEFT JOIN courses c ON c.semester_id = s.id
     WHERE s.year_level_id = ? GROUP BY s.id ORDER BY s.term`,
    year_level_id,
  );
}

export function get_semester(id: string): Semester | undefined {
  return one(`SELECT ${semester_cols} FROM semesters WHERE id = ?`, id);
}

export function find_semester(year_level_id: string, term: number): Semester | undefined {
  return one(`SELECT ${semester_cols} FROM semesters WHERE year_level_id = ? AND term = ?`, year_level_id, term);
}

export function insert_semester(item: Semester): void {
  exec('INSERT INTO semesters (id, year_level_id, term, description) VALUES (?, ?, ?, ?)', item.id, item.year_level_id, item.term, item.description);
}

export function update_semester(id: string, fields: Omit<Semester, 'id' | 'year_level_id'>): void {
  exec('UPDATE semesters SET term = ?, description = ? WHERE id = ?', fields.term, fields.description, id);
}

export function delete_semester(id: string): void {
  exec('DELETE FROM semesters WHERE id = ?', id);
}

export function list_courses(semester_id: string): Course[] {
  return all(`SELECT ${course_cols} FROM courses WHERE semester_id = ? ORDER BY code COLLATE NOCASE`, semester_id);
}

export function get_course(id: string): Course | undefined {
  return one(`SELECT ${course_cols} FROM courses WHERE id = ?`, id);
}

export function find_course_by_code(semester_id: string, code: string): Course | undefined {
  return one(`SELECT ${course_cols} FROM courses WHERE semester_id = ? AND code = ?`, semester_id, code);
}

export function insert_course(course: Course): void {
  exec(
    `INSERT INTO courses (${course_cols}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    course.id,
    course.semester_id,
    course.code,
    course.title,
    course.units,
    course.lecture_hours,
    course.lab_hours,
    course.prerequisites,
    course.description,
    course.image_url,
  );
}

export function update_course(id: string, fields: Omit<Course, 'id'>): void {
  exec(
    'UPDATE courses SET semester_id = ?, code = ?, title = ?, units = ?, lecture_hours = ?, lab_hours = ?, prerequisites = ?, description = ?, image_url = ? WHERE id = ?',
    fields.semester_id,
    fields.code,
    fields.title,
    fields.units,
    fields.lecture_hours,
    fields.lab_hours,
    fields.prerequisites,
    fields.description,
    fields.image_url,
    id,
  );
}

export function delete_course(id: string): void {
  exec('DELETE FROM courses WHERE id = ?', id);
}

export function list_semesters_of_program(program_id: string): (Semester & { level: number })[] {
  return all(
    `SELECT s.id, s.year_level_id, s.term, s.description, y.level
     FROM semesters s JOIN year_levels y ON y.id = s.year_level_id
     WHERE y.program_id = ? ORDER BY y.level, s.term`,
    program_id,
  );
}

export function list_all_courses_of_program(program_id: string): { id: string; code: string; title: string }[] {
  return all(
    `SELECT c.id, c.code, c.title
     FROM courses c JOIN semesters s ON s.id = c.semester_id JOIN year_levels y ON y.id = s.year_level_id
     WHERE y.program_id = ? ORDER BY c.code COLLATE NOCASE`,
    program_id,
  );
}

function like_pattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, '\\$&')}%`;
}

export interface SearchOptions {
  query: string;
  type: string | null;
  program_id: string | null;
  limit: number;
}

export function search_all(options: SearchOptions) {
  const pattern = like_pattern(options.query.toLowerCase());
  const wants = (type: string) => !options.type || options.type === type;
  const program = options.program_id;

  const programs = wants('programs') && !program
    ? all<Program>(
        `SELECT ${program_cols} FROM programs
         WHERE ulower(code) LIKE ? ESCAPE '\\' OR ulower(name) LIKE ? ESCAPE '\\' OR ulower(description) LIKE ? ESCAPE '\\'
         ORDER BY code COLLATE NOCASE LIMIT ?`,
        pattern,
        pattern,
        pattern,
        options.limit,
      )
    : [];

  const courses = wants('courses')
    ? all<{ id: string; code: string; title: string; units: number; program_code: string; level: number; term: number }>(
        `SELECT c.id, c.code, c.title, c.units, p.code AS program_code, y.level, s.term
         FROM courses c
         JOIN semesters s ON s.id = c.semester_id
         JOIN year_levels y ON y.id = s.year_level_id
         JOIN programs p ON p.id = y.program_id
         WHERE (? IS NULL OR p.id = ?)
           AND (ulower(c.code) LIKE ? ESCAPE '\\' OR ulower(c.title) LIKE ? ESCAPE '\\' OR ulower(c.description) LIKE ? ESCAPE '\\')
         ORDER BY c.code COLLATE NOCASE LIMIT ?`,
        program,
        program,
        pattern,
        pattern,
        pattern,
        options.limit,
      )
    : [];

  return { programs, courses };
}

export function list_users(): PublicUser[] {
  return all('SELECT id, email, name, avatar_url, role, created_at FROM users ORDER BY created_at, email');
}

export function find_user_by_email(email: string): User | undefined {
  return one('SELECT id, email, name, avatar_url, password_hash, role, created_at FROM users WHERE email = ?', email);
}

export function find_user_by_id(id: string): User | undefined {
  return one('SELECT id, email, name, avatar_url, password_hash, role, created_at FROM users WHERE id = ?', id);
}

export function insert_user(user: User): void {
  exec(
    'INSERT INTO users (id, email, name, avatar_url, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    user.id,
    user.email,
    user.name ?? '',
    user.avatar_url ?? '',
    user.password_hash,
    user.role,
    user.created_at,
  );
}

export function update_user_info(id: string, name: string, email: string): void {
  exec('UPDATE users SET name = ?, email = ? WHERE id = ?', name, email, id);
}

export function set_user_avatar(id: string, avatar_url: string): void {
  exec('UPDATE users SET avatar_url = ? WHERE id = ?', avatar_url, id);
}

export function set_user_password(id: string, password_hash: string): void {
  exec('UPDATE users SET password_hash = ? WHERE id = ?', password_hash, id);
}

export function set_user_role(id: string, role: string): void {
  exec('UPDATE users SET role = ? WHERE id = ?', role, id);
}

export function delete_user(id: string): void {
  exec('DELETE FROM users WHERE id = ?', id);
}

export function count_admins(): number {
  return one<{ total: number }>("SELECT COUNT(*) AS total FROM users WHERE role = 'admin'")?.total ?? 0;
}

export function count_rows(table: 'programs' | 'year_levels' | 'semesters' | 'courses' | 'users'): number {
  return one<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table}`)?.total ?? 0;
}

