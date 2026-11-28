import { randomUUID } from 'node:crypto';
import { HttpError, send_empty, send_json, type Body } from '../http_utils.js';
import { get_course_or_404, get_program_or_404, get_semester_or_404, get_year_level_or_404 } from '../lookup.js';
import {
  delete_course,
  delete_program,
  delete_semester,
  delete_year_level,
  find_course_by_code,
  find_program_by_code,
  find_program_by_name,
  find_semester,
  find_year_level,
  insert_course,
  insert_program,
  insert_semester,
  insert_year_level,
  update_course,
  update_program,
  update_semester,
  update_year_level,
} from '../queries.js';
import type { Router } from '../router.js';
import type { Course, Program, Semester, YearLevel } from '../types.js';
import { opt_int, opt_text, opt_url, req_number, req_text } from '../validate.js';

const admin = { admin: true };

function parse_program(body: Body, current?: Program): Omit<Program, 'id'> {
  const fields = {
    code: req_text(body, 'code', 20).toUpperCase(),
    name: req_text(body, 'name', 160),
    description: opt_text(body, 'description', 2000),
    image_url: opt_url(body, 'image_url'),
  };
  const same_code = find_program_by_code(fields.code);
  if (same_code && same_code.id !== current?.id) throw new HttpError(409, 'a program with this code already exists');
  const same_name = find_program_by_name(fields.name);
  if (same_name && same_name.id !== current?.id) throw new HttpError(409, 'a program with this name already exists');
  return fields;
}

function parse_year_level(body: Body, program_id: string, current?: YearLevel): Omit<YearLevel, 'id' | 'program_id'> {
  const level = opt_int(body, 'level', 1, 6);
  if (level === null) throw new HttpError(400, 'level is required');
  const same = find_year_level(program_id, level);
  if (same && same.id !== current?.id) throw new HttpError(409, 'this year level already exists in the program');
  return { level, description: opt_text(body, 'description', 1000) };
}

function parse_semester(body: Body, year_level_id: string, current?: Semester): Omit<Semester, 'id' | 'year_level_id'> {
  const term = opt_int(body, 'term', 1, 3);
  if (term === null) throw new HttpError(400, 'term is required');
  const same = find_semester(year_level_id, term);
  if (same && same.id !== current?.id) throw new HttpError(409, 'this semester already exists in the year level');
  return { term, description: opt_text(body, 'description', 1000) };
}

function parse_course(body: Body, current?: Course): Omit<Course, 'id'> {
  const semester = get_semester_or_404(req_text(body, 'semester_id', 64));
  const fields = {
    semester_id: semester.id,
    code: req_text(body, 'code', 30).toUpperCase(),
    title: req_text(body, 'title', 200),
    units: req_number(body, 'units', 0, 30),
    lecture_hours: opt_int(body, 'lecture_hours', 0, 20) ?? 0,
    lab_hours: opt_int(body, 'lab_hours', 0, 20) ?? 0,
    prerequisites: opt_text(body, 'prerequisites', 300),
    description: opt_text(body, 'description', 4000),
    image_url: opt_url(body, 'image_url'),
  };
  const same = find_course_by_code(semester.id, fields.code);
  if (same && same.id !== current?.id) throw new HttpError(409, 'a course with this code already exists in the semester');
  return fields;
}

export function register_admin_routes(router: Router): void {
  router.add('POST', '/api/programs', async ({ res, body }) => {
    const item: Program = { id: randomUUID(), ...parse_program(body) };
    insert_program(item);
    send_json(res, 201, item);
  }, admin);
  router.add('PUT', '/api/programs/:id', async ({ res, params, body }) => {
    const item = get_program_or_404(params.id!);
    const fields = parse_program(body, item);
    update_program(item.id, fields);
    send_json(res, 200, { ...item, ...fields });
  }, admin);
  router.add('DELETE', '/api/programs/:id', async ({ res, params }) => {
    delete_program(get_program_or_404(params.id!).id);
    send_empty(res);
  }, admin);

  router.add('POST', '/api/year_levels', async ({ res, body }) => {
    const program = get_program_or_404(req_text(body, 'program_id', 64));
    const item: YearLevel = { id: randomUUID(), program_id: program.id, ...parse_year_level(body, program.id) };
    insert_year_level(item);
    send_json(res, 201, item);
  }, admin);
  router.add('PUT', '/api/year_levels/:id', async ({ res, params, body }) => {
    const item = get_year_level_or_404(params.id!);
    const fields = parse_year_level(body, item.program_id, item);
    update_year_level(item.id, fields);
    send_json(res, 200, { ...item, ...fields });
  }, admin);
  router.add('DELETE', '/api/year_levels/:id', async ({ res, params }) => {
    delete_year_level(get_year_level_or_404(params.id!).id);
    send_empty(res);
  }, admin);

  router.add('POST', '/api/semesters', async ({ res, body }) => {
    const year_level = get_year_level_or_404(req_text(body, 'year_level_id', 64));
    const item: Semester = { id: randomUUID(), year_level_id: year_level.id, ...parse_semester(body, year_level.id) };
    insert_semester(item);
    send_json(res, 201, item);
  }, admin);
  router.add('PUT', '/api/semesters/:id', async ({ res, params, body }) => {
    const item = get_semester_or_404(params.id!);
    const fields = parse_semester(body, item.year_level_id, item);
    update_semester(item.id, fields);
    send_json(res, 200, { ...item, ...fields });
  }, admin);
  router.add('DELETE', '/api/semesters/:id', async ({ res, params }) => {
    delete_semester(get_semester_or_404(params.id!).id);
    send_empty(res);
  }, admin);

  router.add('POST', '/api/courses', async ({ res, body }) => {
    const item: Course = { id: randomUUID(), ...parse_course(body) };
    insert_course(item);
    send_json(res, 201, item);
  }, admin);
  router.add('PUT', '/api/courses/:id', async ({ res, params, body }) => {
    const item = get_course_or_404(params.id!);
    const fields = parse_course(body, item);
    update_course(item.id, fields);
    send_json(res, 200, { ...item, ...fields });
  }, admin);
  router.add('DELETE', '/api/courses/:id', async ({ res, params }) => {
    delete_course(get_course_or_404(params.id!).id);
    send_empty(res);
  }, admin);
}
