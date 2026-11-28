'use client';

import { FormActions } from '@/components/common/form_layout';
import { useState } from 'react';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { DataTable, type Column } from '@/components/common/data_table';
import { EmptyState } from '@/components/common/empty_state';
import { JerseyBadge } from '@/components/common/jersey_badge';
import { SectionHead } from '@/components/common/section_head';
import { SelectField } from '@/components/common/select_field';
import { SkeletonRows } from '@/components/common/skeleton';
import { StatusTag } from '@/components/common/tag';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { ATTENDANCE_OPTIONS } from '@/shared/utils/options';
import { use_toast } from '@/state/toast_context';
import type { AttendanceRow } from '@/types/api';

export function AttendancePanel({ event_id }: { event_id: number }) {
  const toast = use_toast();
  const state = use_async((signal) => api.get<AttendanceRow[]>(`/events/${event_id}/attendance`, undefined, signal), [event_id]);
  const [edits, set_edits] = useState<Record<number, string>>({});
  const [saving, set_saving] = useState(false);

  const value_of = (row: AttendanceRow) => edits[row.player_id] ?? row.attendance ?? '';

  const save = async (rows: AttendanceRow[]) => {
    const entries = rows.filter((row) => value_of(row)).map((row) => ({ player_id: row.player_id, attendance: value_of(row), note: row.note ?? '' }));
    if (!entries.length) return toast.info('Choose attendance for at least one player.');
    set_saving(true);
    try {
      await api.put(`/events/${event_id}/attendance`, { entries });
      set_edits({});
      toast.success('Attendance saved.');
      state.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save attendance.');
    } finally {
      set_saving(false);
    }
  };

  const columns: Column<AttendanceRow>[] = [
    { key: 'jersey', header: 'No.', render: (row) => <JerseyBadge number={row.jersey_number} /> },
    { key: 'player', header: 'Player', align: 'left', max_width: '16rem', title: (row) => `${row.first_name} ${row.last_name}`, render: (row) => <span className="truncate">{`${row.first_name} ${row.last_name}`}</span> },
    { key: 'position', header: 'Position', render: (row) => row.position_abbreviation },
    { key: 'rsvp', header: 'Reply', render: (row) => (row.rsvp ? <StatusTag status={row.rsvp} /> : '-') },
    {
      key: 'attendance',
      header: 'Attendance',
      render: (row) => (
        <div className="attendance_select">
          <SelectField label="Attendance" value={value_of(row)} on_change={(value) => set_edits((previous) => ({ ...previous, [row.player_id]: value }))} options={ATTENDANCE_OPTIONS} plain />
        </div>
      ),
    },
  ];

  return (
    <section className="stack_sm">
      <SectionHead title="Attendance" />
      <AsyncView state={state} skeleton={<SkeletonRows rows={5} />} is_empty={(rows) => rows.length === 0} empty={<EmptyState icon="users" title="No Players On The Roster" body="Add players to the roster to track attendance." />}>
        {(rows) => (
          <>
            <DataTable columns={columns} rows={rows} row_key={(row) => row.player_id} label="Attendance" min_width="40rem" />
            <FormActions>
              <Button onClick={() => set_edits(Object.fromEntries(rows.map((row) => [row.player_id, 'present'])))}>Mark All Present</Button>
              <Button variant="primary" loading={saving} onClick={() => save(rows)}>Save Attendance</Button>
            </FormActions>
          </>
        )}
      </AsyncView>
    </section>
  );
}
