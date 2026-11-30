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
import { program_fields, program_initial, program_payload, year_level_fields, year_level_initial, year_level_payload } from '../lib/forms';
import { format_units, plural, year_label } from '../lib/format';
import type { YearLevelListItem } from '../lib/types';

type Dialog = { kind: 'program' } | { kind: 'year'; item: YearLevelListItem | null } | null;

export function ProgramPage() {
  const { program_id = '' } = useParams();
  const navigate = useNavigate();
  const { is_admin } = use_auth();
  const { notify } = use_ui();
  const state = use_async(() => api.get_program(program_id), [program_id]);
  const { request_delete, is_busy } = use_delete(state.reload);
  const { request_delete: delete_self, is_busy: is_deleting } = use_delete(() => navigate('/browse'));
  const [dialog, set_dialog] = useState<Dialog>(null);
  use_document_title(state.data?.program.code ?? null);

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
      {({ program, year_levels }) => {
        const next_level = Math.min(6, (year_levels[year_levels.length - 1]?.level ?? 0) + 1);
        const actions = is_admin ? (
          <>
            <button type="button" className="button" onClick={() => set_dialog({ kind: 'program' })}>
              <EditIcon />
              Edit
            </button>
            <button
              type="button"
              className="button button_danger"
              disabled={is_deleting}
              onClick={() =>
                delete_self({
                  resource: 'programs',
                  id: program.id,
                  title: 'Delete Program',
                  message: `Delete "${program.code}" with all of its year levels, semesters and courses? This cannot be undone.`,
                  success: 'Program Deleted',
                })
              }
            >
              <TrashIcon />
              Delete
            </button>
            <button type="button" className="button button_primary" disabled={year_levels.length >= 6} onClick={() => set_dialog({ kind: 'year', item: null })}>
              <PlusIcon />
              <ResponsiveLabel long="Add Year Level" short="Add" />
            </button>
          </>
        ) : undefined;

        return (
          <>
            <StackTrail levels={[{ label: 'Programs', to: '/browse' }, { label: program.code }]} />
            <PageHead title={program.name} subtitle={program.description || 'Pick a year level to see its semesters.'} image_url={program.image_url} actions={actions} />

            <section className="section" aria-labelledby="years_heading">
              <h2 id="years_heading" className="section_title">
                Year Levels
              </h2>
              {year_levels.length === 0 ? (
                <EmptyState title="No Year Levels Yet" message={is_admin ? 'Add the first year level for this program.' : 'No year levels have been added yet.'} />
              ) : (
                <ul className="card_grid">
                  {year_levels.map((item) => (
                    <li key={item.id}>
                      <EntityCard
                        to={`/year_levels/${item.id}`}
                        title={year_label(item.level)}
                        text={item.description}
                        meta={`${plural(item.course_count, 'course')} · ${format_units(item.total_units)} units`}
                        is_busy={is_busy}
                        on_edit={is_admin ? () => set_dialog({ kind: 'year', item }) : undefined}
                        on_delete={
                          is_admin
                            ? () =>
                                request_delete({
                                  resource: 'year_levels',
                                  id: item.id,
                                  title: 'Delete Year Level',
                                  message: `Delete ${year_label(item.level)} with its semesters and courses? This cannot be undone.`,
                                  success: 'Year Level Deleted',
                                })
                            : undefined
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {dialog?.kind === 'program' && (
              <FormModal
                title="Edit Program"
                fields={program_fields}
                initial={program_initial(program)}
                submit_label="Save Changes"
                on_submit={async (values) => {
                  await api.save('programs', program.id, program_payload(values));
                  notify('Program Updated', 'success');
                  state.reload();
                }}
                on_close={() => set_dialog(null)}
              />
            )}
            {dialog?.kind === 'year' && (
              <FormModal
                title={dialog.item ? 'Edit Year Level' : 'Add Year Level'}
                fields={year_level_fields}
                initial={year_level_initial(dialog.item, next_level)}
                submit_label={dialog.item ? 'Save Changes' : 'Add Year Level'}
                on_submit={async (values) => {
                  await api.save('year_levels', dialog.item?.id ?? null, year_level_payload(values, program.id));
                  notify(dialog.item ? 'Year Level Updated' : 'Year Level Added', 'success');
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
