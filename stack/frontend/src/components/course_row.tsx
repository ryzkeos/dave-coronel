import { Link } from 'react-router-dom';
import { format_units } from '../lib/format';
import type { Course } from '../lib/types';
import { EditIcon, TrashIcon } from './icons';

interface CourseRowProps {
  course: Course;
  is_busy?: boolean;
  on_edit?: () => void;
  on_delete?: () => void;
}

export function CourseRow({ course, is_busy = false, on_edit, on_delete }: CourseRowProps) {
  return (
    <li className="course_row">
      <span className="course_code" title={course.code}>
        {course.code}
      </span>
      <div className="course_main">
        <Link to={`/courses/${course.id}`} className="course_title" title={course.title}>
          {course.title}
        </Link>
        <p className="course_sub" title={course.prerequisites}>
          {course.prerequisites ? `Prerequisite: ${course.prerequisites}` : 'No Prerequisite'}
        </p>
      </div>
      <div className="course_side">
        <span className="course_units" title={`${course.lecture_hours} lecture hours, ${course.lab_hours} laboratory hours`}>
          {format_units(course.units)} <small>units</small>
        </span>
        {on_edit && (
          <button type="button" className="icon_button" onClick={on_edit} disabled={is_busy} aria-label={`Edit ${course.code}`}>
            <EditIcon />
          </button>
        )}
        {on_delete && (
          <button type="button" className="icon_button" onClick={on_delete} disabled={is_busy} aria-label={`Delete ${course.code}`}>
            <TrashIcon />
          </button>
        )}
      </div>
    </li>
  );
}
