import { send_json } from '../http_utils.js';
import { get_course_or_404, get_program_or_404, get_semester_or_404, get_year_level_or_404 } from '../lookup.js';
import { list_courses, list_programs, list_semesters, list_semesters_of_program, list_year_levels } from '../queries.js';
import type { Router } from '../router.js';

export function register_public_routes(router: Router): void {
  router.add('GET', '/api/health', async ({ res }) => {
    send_json(res, 200, { status: 'ok' });
  });

  router.add('GET', '/api/programs', async ({ res }) => {
    send_json(res, 200, list_programs());
  });

  router.add('GET', '/api/programs/:id', async ({ res, params }) => {
    const program = get_program_or_404(params.id!);
    send_json(res, 200, { program, year_levels: list_year_levels(program.id) });
  });

  router.add('GET', '/api/year_levels/:id', async ({ res, params }) => {
    const year_level = get_year_level_or_404(params.id!);
    const program = get_program_or_404(year_level.program_id);
    send_json(res, 200, { year_level, program, semesters: list_semesters(year_level.id) });
  });

  router.add('GET', '/api/semesters/:id', async ({ res, params }) => {
    const semester = get_semester_or_404(params.id!);
    const year_level = get_year_level_or_404(semester.year_level_id);
    const program = get_program_or_404(year_level.program_id);
    send_json(res, 200, { semester, year_level, program, courses: list_courses(semester.id) });
  });

  router.add('GET', '/api/courses/:id', async ({ res, params }) => {
    const course = get_course_or_404(params.id!);
    const semester = get_semester_or_404(course.semester_id);
    const year_level = get_year_level_or_404(semester.year_level_id);
    const program = get_program_or_404(year_level.program_id);
    send_json(res, 200, {
      course,
      semester,
      year_level,
      program,
      semesters: list_semesters_of_program(program.id),
      classmates: list_courses(semester.id).filter((item) => item.id !== course.id),
    });
  });
}
