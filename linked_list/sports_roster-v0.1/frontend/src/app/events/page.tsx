'use client';

import { Row } from '@/components/common/row';
import { useState } from 'react';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { EmptyState } from '@/components/common/empty_state';
import { PageHead } from '@/components/common/page_head';
import { Pager } from '@/components/common/pager';
import { Segmented } from '@/components/common/segmented';
import { SelectField } from '@/components/common/select_field';
import { SkeletonRows } from '@/components/common/skeleton';
import { EventFormDialog } from '@/components/events/event_form';
import { EventRow } from '@/components/events/event_row';
import { PAGE_SIZE } from '@/config/env';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { EVENT_TYPE_OPTIONS } from '@/shared/utils/options';
import { is_staff } from '@/shared/utils/role';
import { use_auth } from '@/state/auth_context';
import { use_confirm } from '@/state/confirm_context';
import { use_toast } from '@/state/toast_context';
import type { Paged, Team, TeamEvent } from '@/types/api';

const WHEN_OPTIONS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: '', label: 'All' },
];

export default function EventsPage() {
  const { user } = use_auth();
  const toast = use_toast();
  const confirm = use_confirm();
  const staff = is_staff(user?.role);
  const [when, set_when] = useState('upcoming');
  const [team_id, set_team_id] = useState('');
  const [type, set_type] = useState('');
  const [page, set_page] = useState(1);
  const [form, set_form] = useState<{ event?: TeamEvent } | null>(null);
  const teams = use_async((signal) => api.get<Team[]>('/teams', user?.role === 'coach' ? { mine: 1 } : undefined, signal), [user?.role]);
  const state = use_async((signal) => api.page<TeamEvent>('/events', { when, team_id, type, page, page_size: PAGE_SIZE }, signal), [when, team_id, type, page]);
  const manageable_teams = (teams.data ?? []).filter((team) => team.is_active);

  const remove = async (event: TeamEvent) => {
    const ok = await confirm({ title: 'Delete Event', message: `Delete ${event.title}? Replies and attendance for it are removed too.`, confirm_label: 'Delete Event', tone: 'danger' });
    if (!ok) return;
    try {
      await api.del(`/events/${event.id}`);
      toast.success('Event deleted.');
      state.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete the event.');
    }
  };

  return (
    <>
      <PageHead title="Events" subtitle="Practices, games, tryouts and meetings." actions={staff ? <Button variant="primary" icon="plus" short_label="New" disabled={manageable_teams.length === 0} disabled_reason="Create a team first." onClick={() => set_form({})}>New Event</Button> : undefined} />
      <Segmented label="Time" value={when} options={WHEN_OPTIONS} on_change={(value) => { set_when(value); set_page(1); }} />
      <Row justify="between" wrap className="toolbar">
        <SelectField label="Team" value={team_id} on_change={(value) => { set_team_id(value); set_page(1); }} options={(teams.data ?? []).map((team) => ({ value: String(team.id), label: `${team.name} (${team.season})` }))} empty_label="All Teams" plain />
        <SelectField label="Type" value={type} on_change={(value) => { set_type(value); set_page(1); }} options={EVENT_TYPE_OPTIONS} empty_label="All Types" plain />
      </Row>
      <AsyncView
        state={state}
        skeleton={<SkeletonRows rows={5} />}
        is_empty={(result: Paged<TeamEvent>) => result.data.length === 0}
        empty={<EmptyState icon="calendar" title="No Events" body={staff ? 'Schedule a practice or game for your team.' : 'Nothing is scheduled for your teams.'} />}
      >
        {(result) => (
          <>
            <section className="card list_box">
              {result.data.map((event) => <EventRow key={event.id} event={event} is_player={user?.role === 'player'} on_edit={(item) => set_form({ event: item })} on_delete={remove} />)}
            </section>
            <Pager meta={result.meta} on_change={set_page} />
          </>
        )}
      </AsyncView>
      {form ? <EventFormDialog open event={form.event} teams={manageable_teams} default_team_id={team_id ? Number(team_id) : undefined} on_close={() => set_form(null)} on_saved={() => { set_form(null); state.reload(); }} /> : null}
    </>
  );
}
