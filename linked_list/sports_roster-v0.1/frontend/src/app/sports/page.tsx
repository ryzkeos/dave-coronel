'use client';

import { FormActions } from '@/components/common/form_layout';
import { useState } from 'react';
import { RoleGate } from '@/components/auth/role_gate';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { DataTable, type Column } from '@/components/common/data_table';
import { EmptyState } from '@/components/common/empty_state';
import { IconButton } from '@/components/common/icon_button';
import { PageHead } from '@/components/common/page_head';
import { SectionHead } from '@/components/common/section_head';
import { SkeletonRows } from '@/components/common/skeleton';
import { Tag } from '@/components/common/tag';
import { PositionDialog, SportDialog } from '@/components/teams/sport_dialogs';
import { api } from '@/services/api';
import { use_sports } from '@/shared/hooks/use_sports';
import { format_number } from '@/shared/utils/format';
import { use_confirm } from '@/state/confirm_context';
import { use_toast } from '@/state/toast_context';
import type { Position, Sport } from '@/types/api';

type Dialog = { kind: 'sport'; sport?: Sport } | { kind: 'position'; sport: Sport; position?: Position };

export default function SportsPage() {
  const { state } = use_sports(true);
  const toast = use_toast();
  const confirm = use_confirm();
  const [dialog, set_dialog] = useState<Dialog | null>(null);

  const done = () => {
    set_dialog(null);
    state.reload();
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast.success(message);
      state.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong.');
    }
  };

  const remove_sport = async (sport: Sport) => {
    if (await confirm({ title: 'Delete Sport', message: `Delete ${sport.name} and its positions? Sports with teams cannot be deleted.`, confirm_label: 'Delete Sport', tone: 'danger' })) {
      run(() => api.del(`/sports/${sport.id}`), 'Sport deleted.');
    }
  };

  const remove_position = async (position: Position) => {
    if (await confirm({ title: 'Delete Position', message: `Delete ${position.name}? Positions used on a roster cannot be deleted.`, confirm_label: 'Delete Position', tone: 'danger' })) {
      run(() => api.del(`/positions/${position.id}`), 'Position deleted.');
    }
  };

  const position_columns = (sport: Sport): Column<Position>[] => [
    { key: 'name', header: 'Position', align: 'left', max_width: '20rem', render: (row) => <span className="truncate">{row.name}</span>, title: (row) => row.name },
    { key: 'abbreviation', header: 'Abbreviation', render: (row) => row.abbreviation },
    { key: 'order', header: 'Order', render: (row) => format_number(row.sort_order) },
    {
      key: 'actions',
      header: 'Actions',
      actions: true,
      render: (row) => (
        <>
          <IconButton icon="edit" label={`Edit ${row.name}`} onClick={() => set_dialog({ kind: 'position', sport, position: row })} />
          <IconButton icon="trash" tone="danger" label={`Delete ${row.name}`} onClick={() => remove_position(row)} />
        </>
      ),
    },
  ];

  return (
    <RoleGate roles={['admin']}>
      <PageHead title="Sports" subtitle="Set roster sizes, jersey ranges and positions for each sport." actions={<Button variant="primary" icon="plus" short_label="New" onClick={() => set_dialog({ kind: 'sport' })}>New Sport</Button>} />
      <AsyncView state={state} skeleton={<SkeletonRows rows={4} />} is_empty={(sports) => sports.length === 0} empty={<EmptyState icon="ball" title="No Sports Yet" body="Add a sport to start creating teams." action={<Button variant="primary" icon="plus" onClick={() => set_dialog({ kind: 'sport' })}>New Sport</Button>} />}>
        {(sports) => (
          <div className="stack">
            {sports.map((sport) => (
              <section key={sport.id} className="card stack">
                <SectionHead
                  title={sport.name}
                  note={
                    <>
                      {!sport.is_active ? <Tag tone="neutral" icon="ban">Disabled</Tag> : null}
                      <Tag tone="neutral" icon="users">{`${sport.roster_limit} players`}</Tag>
                      <Tag tone="neutral" icon="team">{`${sport.team_count} teams`}</Tag>
                    </>
                  }
                  action={
                    <>
                      <IconButton icon="edit" label={`Edit ${sport.name}`} onClick={() => set_dialog({ kind: 'sport', sport })} />
                      <IconButton icon={sport.is_active ? 'ban' : 'check'} label={sport.is_active ? `Disable ${sport.name}` : `Enable ${sport.name}`} onClick={() => run(() => api.put(`/sports/${sport.id}`, { is_active: !sport.is_active }), sport.is_active ? 'Sport disabled.' : 'Sport enabled.')} />
                      <IconButton icon="trash" tone="danger" label={`Delete ${sport.name}`} onClick={() => remove_sport(sport)} />
                    </>
                  }
                />
                <p className="page_head_sub">{format_number(sport.players_on_field)} on the field, jersey numbers {sport.jersey_min} to {sport.jersey_max}.</p>
                {sport.positions.length ? (
                  <DataTable columns={position_columns(sport)} rows={sport.positions} row_key={(row) => row.id} label={`${sport.name} positions`} min_width="28rem" />
                ) : (
                  <EmptyState icon="list" title="No Positions" body="Add positions so players can be placed on the field." />
                )}
                <FormActions><Button icon="plus" short_label="Add" onClick={() => set_dialog({ kind: 'position', sport })}>Add Position</Button></FormActions>
              </section>
            ))}
          </div>
        )}
      </AsyncView>
      {dialog?.kind === 'sport' ? <SportDialog sport={dialog.sport} on_close={() => set_dialog(null)} on_saved={done} /> : null}
      {dialog?.kind === 'position' ? <PositionDialog sport={dialog.sport} position={dialog.position} on_close={() => set_dialog(null)} on_saved={done} /> : null}
    </RoleGate>
  );
}
