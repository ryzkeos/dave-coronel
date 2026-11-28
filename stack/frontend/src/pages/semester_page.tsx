import { useState } from 'react';
import { ResponsiveLabel } from '../components/responsive_label';
import { useNavigate, useParams } from 'react-router-dom';
import { AsyncView } from '../components/async_view';
import { CourseRow } from '../components/course_row';
import { EmptyState } from '../components/empty_state';
import { FormModal } from '../components/form_modal';
import { EditIcon, PlusIcon, TrashIcon } from '../components/icons';
import { PageHead } from '../components/page_head';
import { StackTrail } from '../components/stack_trail';
import { CardGridSkeleton, DetailSkeleton } from '../components/skeleton';
import { use_auth } from '../context/auth_context';
import { use_ui } from '../context/ui_context';
import { use_async } from '../hooks/use_async';
import { use_delete } from '../hooks/use_delete';
import { use_document_title } from '../hooks/use_document_title';
import { api } from '../lib/api';
import { course_fields, course_initial, course_payload, semester_fields, semester_initial, semester_payload } from '../lib/forms';
import { format_units, plural, term_label, year_label } from '../lib/format';
import type { Course } from '../lib/types';

type Dialog = { kind: 'semester' } | { kind: 'course'; item: Course | null } | null;

export function SemesterPage() {
  const { semester_id = '' } = useParams();
  const navigate = useNavigate();
  const { is_admin } = use_auth();
  const { notify } = use_ui();
  const state = use_async(() => api.get_semester(semester_id), [semester_id]);
  const { request_delete, is_busy } = use_delete(state.reload);
  const back_to_year = () => navigate(state.data ? `/year_levels/${state.data.year_level.id}` : '/browse');
  const { request_delete: delete_self, is_busy: is_deleting } = use_delete(back_to_year);
  const [dialog, set_dialog] = useState<Dialog>(null);
  use_document_title(state.data ? `${state.data.program.code} ${term_label(state.data.semester.term)}` : null);

  return (
    <AsyncView
      state={state}
      skeleton={
        <>
          <DetailSkeleton />
          <CardGridSkeleton count={4} />
        </>
      }
    >
      {({ semester, year_level, program, courses }) => {
        const label = term_label(semester.term);
        const total_units = courses.reduce((sum, course) => sum + course.units, 0);
        const actions = is_admin ? (
          <>
            <button type="button" className="button" onClick={() => set_dialog({ kind: 'semester' })}>
              <EditIcon />
              Edit
            </button>
            <button
              type="button"
              className="button button_danger"
              disabled={is_deleting}
              onClick={() =>
                delete_self({
                  resource: 'semesters',
                  id: semester.id,
                  title: 'Delete Semester',
                  message: `Delete ${label} with all of its courses? This cannot be undone.`,
                  success: 'Semester Deleted',
                })
              }
            >
              <TrashIcon />
              Delete
            </button>
            <button type="button" className="button button_primary" onClick={() => set_dialog({ kind: 'course', item: null })}>
              <PlusIcon />
              <ResponsiveLabel long="Add Course" short="Add" />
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
                { label },
              ]}
            />
            <PageHead
              title={label}
              subtitle={`${program.code} · ${year_label(year_level.level)} · ${plural(courses.length, 'course')} · ${format_units(total_units)} units`}
              actions={actions}
            />

            <section className="section" aria-labelledby="courses_heading">
              <h2 id="courses_heading" className="section_title">
                Courses
              </h2>
              {courses.length === 0 ? (
                <EmptyState title="No Courses Yet" message={is_admin ? 'Add the first course for this semester.' : 'No courses have been added yet.'} />
              ) : (
                <ul className="course_list">
                  {courses.map((course) => (
                    <CourseRow
                      key={course.id}
                      course={course}
                      is_busy={is_busy}
                      on_edit={is_admin ? () => set_dialog({ kind: 'course', item: course }) : undefined}
                      on_delete={
                        is_admin
                          ? () =>
                              request_delete({
                                resource: 'courses',
                                id: course.id,
                                title: 'Delete Course',
                                message: `Delete "${course.code}"? This cannot be undone.`,
                                success: 'Course Deleted',
                              })
                          : undefined
                      }
                    />
                  ))}
                </ul>
              )}
            </section>

            {dialog?.kind === 'semester' && (
              <FormModal
                title="Edit Semester"
                fields={semester_fields}
                initial={semester_initial(semester, semester.term)}
                submit_label="Save Changes"
                on_submit={async (values) => {
                  await api.save('semesters', semester.id, semester_payload(values, year_level.id));
                  notify('Semester Updated', 'success');
                  state.reload();
                }}
                on_close={() => set_dialog(null)}
              />
            )}
            {dialog?.kind === 'course' && (
              <FormModal
                title={dialog.item ? 'Edit Course' : 'Add Course'}
                fields={course_fields}
                initial={course_initial(dialog.item)}
                submit_label={dialog.item ? 'Save Changes' : 'Add Course'}
                on_submit={async (values) => {
                  await api.save('courses', dialog.item?.id ?? null, course_payload(values, semester.id));
                  notify(dialog.item ? 'Course Updated' : 'Course Added', 'success');
                  state.reload();
                }}
                on_close={() => set_dialog(null)}
              />
            )}
          </>
        );
      }}
    </AsyncView>
  );
}
