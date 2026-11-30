import { useState, type ReactNode } from 'react';
import { ResponsiveLabel } from '../components/responsive_label';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AsyncView } from '../components/async_view';
import { CourseRow } from '../components/course_row';
import { FormModal } from '../components/form_modal';
import { EditIcon, TrashIcon } from '../components/icons';
import { Marquee } from '../components/marquee';
import { PageHead } from '../components/page_head';
import { DetailSkeleton } from '../components/skeleton';
import { StackTrail } from '../components/stack_trail';
import { use_auth } from '../context/auth_context';
import { use_ui } from '../context/ui_context';
import { use_async } from '../hooks/use_async';
import { use_delete } from '../hooks/use_delete';
import { use_document_title } from '../hooks/use_document_title';
import { api } from '../lib/api';
import { course_fields, course_initial, course_payload } from '../lib/forms';
import { format_units, show, term_label, year_label } from '../lib/format';
import { format_text } from '../lib/text_case';

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="info_item">
      <dt>{label}</dt>
      <dd>
        <Marquee>{children}</Marquee>
      </dd>
    </div>
  );
}

export function CoursePage() {
  const { course_id = '' } = useParams();
  const navigate = useNavigate();
  const { is_admin } = use_auth();
  const { notify } = use_ui();
  const state = use_async(() => api.get_course(course_id), [course_id]);
  const [is_editing, set_is_editing] = useState(false);
  const back_to_semester = () => navigate(state.data ? `/semesters/${state.data.semester.id}` : '/browse');
  const { request_delete, is_busy } = use_delete(back_to_semester);
  use_document_title(state.data ? `${state.data.course.code} ${state.data.course.title}` : null);

  return (
    <AsyncView state={state} skeleton={<DetailSkeleton />}>
      {({ course, semester, year_level, program, classmates }) => {
        const actions = is_admin ? (
          <>
            <button type="button" className="button" onClick={() => set_is_editing(true)} disabled={is_busy}>
              <EditIcon />
              <ResponsiveLabel long="Edit Info" short="Edit" />
            </button>
            <button
              type="button"
              className="button button_danger"
              disabled={is_busy}
              onClick={() =>
                request_delete({
                  resource: 'courses',
                  id: course.id,
                  title: 'Delete Course',
                  message: `Delete "${course.code}"? This cannot be undone.`,
                  success: 'Course Deleted',
                })
              }
            >
              <TrashIcon />
              Delete
            </button>
          </>
        ) : undefined;

        return (
          <>
            <StackTrail
              levels={[
                { label: 'Programs', to: '/browse' },
                { label: program.code, to: `/programs/${program.id}` },
                { label: year_label(year_level.level), to: `/year_levels/${year_level.id}` },
                { label: term_label(semester.term), to: `/semesters/${semester.id}` },
                { label: course.code },
              ]}
            />
            <PageHead title={course.title} subtitle={`${course.code} · ${format_units(course.units)} units`} image_url={course.image_url} actions={actions} />

            <section className="section" aria-labelledby="info_heading">
              <h2 id="info_heading" className="section_title">
                Course Information
              </h2>
              <dl className="info_grid">
                <InfoItem label="Course Code">{course.code}</InfoItem>
                <InfoItem label="Units">{format_units(course.units)}</InfoItem>
                <InfoItem label="Lecture Hours">{course.lecture_hours}</InfoItem>
                <InfoItem label="Laboratory Hours">{course.lab_hours}</InfoItem>
                <InfoItem label="Total Hours">{course.lecture_hours + course.lab_hours}</InfoItem>
                <InfoItem label="Prerequisites">{show(course.prerequisites)}</InfoItem>
                <InfoItem label="Program">
                  <Link to={`/programs/${program.id}`}>{program.code}</Link>
                </InfoItem>
                <InfoItem label="Year Level">
                  <Link to={`/year_levels/${year_level.id}`}>{year_label(year_level.level)}</Link>
                </InfoItem>
                <InfoItem label="Term">
                  <Link to={`/semesters/${semester.id}`}>{term_label(semester.term)}</Link>
                </InfoItem>
              </dl>
              {course.description && (
                <div className="text_block">
                  <p>{format_text(course.description)}</p>
                </div>
              )}
            </section>

            {classmates.length > 0 && (
              <section className="section" aria-labelledby="same_term_heading">
                <h2 id="same_term_heading" className="section_title">
                  Same Semester
                </h2>
                <ul className="course_list">
                  {classmates.map((item) => (
                    <CourseRow key={item.id} course={item} />
                  ))}
                </ul>
              </section>
            )}

            {is_editing && (
              <FormModal
                title="Edit Course"
                fields={course_fields}
                initial={course_initial(course)}
                submit_label="Save Changes"
                on_submit={async (values) => {
                  await api.save('courses', course.id, course_payload(values, semester.id));
                  notify('Course Updated', 'success');
                  state.reload();
                }}
                on_close={() => set_is_editing(false)}
              />
            )}
          </>
        );
      }}
    </AsyncView>
  );
}
