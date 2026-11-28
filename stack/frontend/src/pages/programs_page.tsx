import { useState } from 'react';
import { ResponsiveLabel } from '../components/responsive_label';
import { AsyncView } from '../components/async_view';
import { EmptyState } from '../components/empty_state';
import { EntityCard } from '../components/entity_card';
import { FormModal } from '../components/form_modal';
import { PlusIcon } from '../components/icons';
import { PageHead } from '../components/page_head';
import { StackTrail } from '../components/stack_trail';
import { CardGridSkeleton } from '../components/skeleton';
import { use_auth } from '../context/auth_context';
import { use_ui } from '../context/ui_context';
import { use_async } from '../hooks/use_async';
import { use_delete } from '../hooks/use_delete';
import { use_document_title } from '../hooks/use_document_title';
import { api } from '../lib/api';
import { program_fields, program_initial, program_payload } from '../lib/forms';
import { format_units, plural } from '../lib/format';
import type { ProgramListItem } from '../lib/types';

export function ProgramsPage() {
  const { is_admin } = use_auth();
  const { notify } = use_ui();
  const state = use_async(() => api.list_programs(), []);
  const { request_delete, is_busy } = use_delete(state.reload);
  const [dialog, set_dialog] = useState<{ program: ProgramListItem | null } | null>(null);
  use_document_title('Programs');

  const add_button = is_admin ? (
    <button type="button" className="button button_primary" onClick={() => set_dialog({ program: null })}>
      <PlusIcon />
      <ResponsiveLabel long="Add Program" short="Add" />
    </button>
  ) : undefined;

  return (
    <>
      <StackTrail levels={[{ label: 'Programs' }]} />
      <PageHead title="CEIT Programs" subtitle="Pick a program to open its curriculum." actions={add_button} />
      <AsyncView state={state} skeleton={<CardGridSkeleton />}>
        {(programs) =>
          programs.length === 0 ? (
            <EmptyState
              title="No Programs Yet"
              message={is_admin ? 'Add the first program to get started.' : 'Nothing has been added yet. Please check back later.'}
              action={add_button}
            />
          ) : (
            <ul className="card_grid">
              {programs.map((program) => (
                <li key={program.id}>
                  <EntityCard
                    to={`/programs/${program.id}`}
                    title={program.code}
                    subtitle={program.name}
                    text={program.description}
                    meta={`${plural(program.course_count, 'course')} · ${format_units(program.total_units)} units`}
                    image_url={program.image_url}
                    with_media
                    is_busy={is_busy}
                    on_edit={is_admin ? () => set_dialog({ program }) : undefined}
                    on_delete={
                      is_admin
                        ? () =>
                            request_delete({
                              resource: 'programs',
                              id: program.id,
                              title: 'Delete Program',
                              message: `Delete "${program.code}" with all of its year levels, semesters and courses? This cannot be undone.`,
                              success: 'Program Deleted',
                            })
                        : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          )
        }
      </AsyncView>
      {dialog && (
        <FormModal
          title={dialog.program ? 'Edit Program' : 'Add Program'}
          fields={program_fields}
          initial={program_initial(dialog.program)}
          submit_label={dialog.program ? 'Save Changes' : 'Add Program'}
          on_submit={async (values) => {
            await api.save('programs', dialog.program?.id ?? null, program_payload(values));
            notify(dialog.program ? 'Program Updated' : 'Program Added', 'success');
            state.reload();
          }}
          on_close={() => set_dialog(null)}
        />
      )}
    </>
  );
}
