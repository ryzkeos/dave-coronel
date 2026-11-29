'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/components/common/avatar';
import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { CheckField } from '@/components/common/check_field';
import { DataTable, type Column } from '@/components/common/data_table';
import { EmptyState } from '@/components/common/empty_state';
import { IconButton } from '@/components/common/icon_button';
import { JerseyBadge } from '@/components/common/jersey_badge';
import { Modal } from '@/components/common/modal';
import { SelectField } from '@/components/common/select_field';
import { StatusTag, Tag } from '@/components/common/tag';
import { TextArea, TextField } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_form } from '@/shared/hooks/use_form';
import { use_sports } from '@/shared/hooks/use_sports';
import { format_unit, text_or_dash } from '@/shared/utils/format';
import { ROSTER_STATUS_OPTIONS } from '@/shared/utils/options';
import { LineupSpotlight, use_spotlight } from './lineup_spotlight';
import { use_toast } from '@/state/toast_context';
import type { RosterRow, Team } from '@/types/api';

type Values = Record<string, string | boolean>;

function EditEntryDialog({ entry, team, open, on_close, on_done }: { entry: RosterRow; team: Team; open: boolean; on_close: () => void; on_done: () => void }) {
  const toast = use_toast();
  const { positions_for } = use_sports();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({
    position_id: String(entry.position_id),
    jersey_number: String(entry.jersey_number),
    status: entry.status,
    is_captain: entry.is_captain,
  });
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      await api.put(`/roster/${entry.id}`, current);
      toast.success('Roster entry updated.');
      on_done();
    }, values);
  };
  return (
    <Modal open={open} title={`Edit ${entry.first_name} ${entry.last_name}`} on_close={on_close} size="sm" dismissible={false} footer={<><Button onClick={on_close} disabled={submitting}>Cancel</Button><Button variant="primary" loading={submitting} onClick={save}>Save Changes</Button></>}>
      <form onSubmit={save} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <SelectField label="Position" required value={values.position_id as string} on_change={(value) => set('position_id', value)} options={positions_for(team.sport_id)} error={errors.position_id} />
        <TextField label={`Jersey Number (${team.jersey_min} To ${team.jersey_max})`} required type="number" inputMode="numeric" value={values.jersey_number as string} on_change={(value) => set('jersey_number', value)} error={errors.jersey_number} />
        <SelectField label="Status" required value={values.status as string} on_change={(value) => set('status', value)} options={ROSTER_STATUS_OPTIONS} error={errors.status} />
        <CheckField label="Team Captain" checked={values.is_captain as boolean} on_change={(checked) => set('is_captain', checked)} />
      </form>
    </Modal>
  );
}

function ReleaseDialog({ entry, open, on_close, on_done }: { entry: RosterRow; open: boolean; on_close: () => void; on_done: () => void }) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({ left_reason: '' });
  const release = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      await api.post(`/roster/${entry.id}/release`, current);
      toast.success('Player released.');
      on_done();
    }, values);
  };
  return (
    <Modal open={open} title={`Release ${entry.first_name} ${entry.last_name}`} on_close={on_close} size="sm" dismissible={false} footer={<><Button onClick={on_close} disabled={submitting}>Cancel</Button><Button variant="danger" icon="log_out" loading={submitting} onClick={release}>Release Player</Button></>}>
      <form onSubmit={release} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <TextArea label="Reason" required value={values.left_reason as string} on_change={(value) => set('left_reason', value)} error={errors.left_reason} rows={2} maxLength={300} />
      </form>
    </Modal>
  );
}

export function RosterPanel({ rows, team, can_manage, can_open_players, on_changed }: { rows: RosterRow[]; team: Team; can_manage: boolean; can_open_players: boolean; on_changed: () => void }) {
  const spot = use_spotlight(rows.length);
  const [editing, set_editing] = useState<RosterRow | null>(null);
  const [releasing, set_releasing] = useState<RosterRow | null>(null);
  const [moving, set_moving] = useState(false);
  const toast = use_toast();

  const move = async (row: RosterRow, direction: 'up' | 'down') => {
    const index = rows.findIndex((item) => item.id === row.id);
    const after = direction === 'up' ? (rows[index - 2]?.id ?? null) : (rows[index + 1]?.id ?? null);
    set_moving(true);
    try {
      await api.put(`/teams/${team.id}/lineup`, { entry_id: row.id, after_entry_id: after });
      on_changed();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'Could not move the player.');
    } finally {
      set_moving(false);
    }
  };

  const columns: Column<RosterRow>[] = [
    { key: 'order', header: 'Order', render: (row) => row.lineup_position },
    { key: 'jersey', header: 'No.', render: (row) => <JerseyBadge number={row.jersey_number} /> },
    {
      key: 'player',
      header: 'Player',
      align: 'left',
      max_width: '18rem',
      title: (row) => `${row.first_name} ${row.last_name}`,
      render: (row) => (
        <>
          <Avatar name={`${row.first_name} ${row.last_name}`} src={row.photo_url} size="sm" />
          {can_open_players ? <Link href={`/players/${row.player_id}`} className="truncate">{`${row.first_name} ${row.last_name}`}</Link> : <span className="truncate">{`${row.first_name} ${row.last_name}`}</span>}
          {row.is_captain ? <Tag tone="accent" icon="star">Captain</Tag> : null}
        </>
      ),
    },
    { key: 'position', header: 'Position', render: (row) => <span title={row.position_name}>{row.position_abbreviation}</span> },
    { key: 'status', header: 'Status', render: (row) => <StatusTag status={row.status} /> },
  ];
  if (can_manage) {
    columns.push(
      { key: 'age', header: 'Age', render: (row) => text_or_dash(row.age) },
      { key: 'height', header: 'Height', render: (row) => format_unit(row.height_cm, 'cm') },
      { key: 'weight', header: 'Weight', render: (row) => format_unit(row.weight_kg, 'kg') },
      { key: 'phone', header: 'Phone', render: (row) => text_or_dash(row.phone) },
      {
        key: 'actions',
        header: 'Actions',
        actions: true,
        render: (row) => (
          <>
            <IconButton icon="chevron_up" label={`Move ${row.first_name} ${row.last_name} earlier in the lineup`} disabled={moving || row.prev_id === null} onClick={() => move(row, 'up')} />
            <IconButton icon="chevron_down" label={`Move ${row.first_name} ${row.last_name} later in the lineup`} disabled={moving || row.next_id === null} onClick={() => move(row, 'down')} />
            <IconButton icon="edit" label={`Edit ${row.first_name} ${row.last_name}`} onClick={() => set_editing(row)} />
            <IconButton icon="log_out" tone="danger" label={`Release ${row.first_name} ${row.last_name}`} onClick={() => set_releasing(row)} />
          </>
        ),
      },
    );
  }

  if (!rows.length) {
    return <EmptyState icon="users" title="No Players Yet" body="Approved players appear here once they join the official roster." />;
  }
  return (
    <>
      <LineupSpotlight rows={rows} index={spot} />
      <DataTable columns={columns} rows={rows} row_key={(row) => row.id} label={`${team.name} roster`} min_width={can_manage ? '64rem' : '38rem'} active_key={rows[spot]?.id ?? null} />
      {editing ? <EditEntryDialog entry={editing} team={team} open on_close={() => set_editing(null)} on_done={() => { set_editing(null); on_changed(); }} /> : null}
      {releasing ? <ReleaseDialog entry={releasing} open on_close={() => set_releasing(null)} on_done={() => { set_releasing(null); on_changed(); }} /> : null}
    </>
  );
}
