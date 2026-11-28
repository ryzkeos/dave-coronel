import { useState } from 'react';
import { ResponsiveLabel } from '../components/responsive_label';
import { useNavigate, useParams } from 'react-router-dom';
import { AsyncView } from '../components/async_view';
import { EmptyState } from '../components/empty_state';
import { EntityCard } from '../components/entity_card';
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
import { semester_fields, semester_initial, semester_payload, year_level_fields, year_level_initial, year_level_payload } from '../lib/forms';
import { format_units, plural, term_label, year_label } from '../lib/format';
import type { SemesterListItem } from '../lib/types';

type Dialog = { kind: 'year' } | { kind: 'semester'; item: SemesterListItem | null } | null;

export function YearLevelPage() {
  const { year_level_id = '' } = useParams();
  const navigate = useNavigate();
  const { is_admin } = use_auth();
  const { notify } = use_ui();
  const state = use_async(() => api.get_year_level(year_level_id), [year_level_id]);
  const { request_delete, is_busy } = use_delete(state.reload);
  const back_to_program = () => navigate(state.data ? `/programs/${state.data.program.id}` : '/browse');
  const { request_delete: delete_self, is_busy: is_deleting } = use_delete(back_to_program);
  const [dialog, set_dialog] = useState<Dialog>(null);
  use_document_title(state.data ? `${state.data.program.code} ${year_label(state.data.year_level.level)}` : null);

  return (
    <AsyncView
      state={state}
      skeleton={
        <>
          <DetailSkeleton />
          <CardGridSkeleton count={3} />
        </>
      }
    >
      {({ year_level, program, semesters }) => {
        const next_term = Math.min(3, (semesters[semesters.length - 1]?.term ?? 0) + 1);
        const label = year_label(year_level.level);
        const actions = is_admin ? (
          <>
            <button type="button" className="button" onClick={() => set_dialog({ kind: 'year' })}>
              <EditIcon />
              Edit
            </button>
            <button
              type="button"
              className="button button_danger"
              disabled={is_deleting}
              onClick={() =>
                delete_self({
                  resource: 'year_levels',
                  id: year_level.id,
                  title: 'Delete Year Level',
                  message: `Delete ${label} with its semesters and courses? This cannot be undone.`,
                  success: 'Year Level Deleted',
                })
              }
            >
              <TrashIcon />
              Delete
            </button>
            <button type="button" className="button button_primary" disabled={semesters.length >= 3} onClick={() => set_dialog({ kind: 'semester', item: null })}>
              <PlusIcon />
              <ResponsiveLabel long="Add Semester" short="Add" />
            </button>
          </>
        ) : undefined;

        return (
          <>
            <StackTrail
              levels={[
                { label: 'Programs', to: '/browse' },
                { label: program.code, to: `/programs/${program.id}` },
                { label },
              ]}
            />
            <PageHead title={label} subtitle={`${program.code} · ${year_level.description || 'Pick a semester to see its courses.'}`} actions={actions} />

            <section className="section" aria-labelledby="semesters_heading">
              <h2 id="semesters_heading" className="section_title">
                Semesters
              </h2>
              {semesters.length === 0 ? (
                <EmptyState title="No Semesters Yet" message={is_admin ? 'Add the first semester for this year.' : 'No semesters have been added yet.'} />
              ) : (
                <ul className="card_grid">
                  {semesters.map((item) => (
                    <li key={item.id}>
                      <EntityCard
                        to={`/semesters/${item.id}`}
                        title={term_label(item.term)}
                        text={item.description}
                        meta={`${plural(item.course_count, 'course')} · ${format_units(item.total_units)} units`}
                        is_busy={is_busy}
                        on_edit={is_admin ? () => set_dialog({ kind: 'semester', item }) : undefined}
                        on_delete={
                          is_admin
                            ? () =>
                                request_delete({
                                  resource: 'semesters',
                                  id: item.id,
                                  title: 'Delete Semester',
                                  message: `Delete ${term_label(item.term)} with all of its courses? This cannot be undone.`,
                                  success: 'Semester Deleted',
                                })
                            : undefined
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {dialog?.kind === 'year' && (
              <FormModal
                title="Edit Year Level"
                fields={year_level_fields}
                initial={year_level_initial(year_level, year_level.level)}
                submit_label="Save Changes"
                on_submit={async (values) => {
                  await api.save('year_levels', year_level.id, year_level_payload(values, program.id));
                  notify('Year Level Updated', 'success');
                  state.reload();
                }}
                on_close={() => set_dialog(null)}
              />
            )}
            {dialog?.kind === 'semester' && (
              <FormModal
                title={dialog.item ? 'Edit Semester' : 'Add Semester'}
                fields={semester_fields}
                initial={semester_initial(dialog.item, next_term)}
                submit_label={dialog.item ? 'Save Changes' : 'Add Semester'}
                on_submit={async (values) => {
                  await api.save('semesters', dialog.item?.id ?? null, semester_payload(values, year_level.id));
                  notify(dialog.item ? 'Semester Updated' : 'Semester Added', 'success');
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
