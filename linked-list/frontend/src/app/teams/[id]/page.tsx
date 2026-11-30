'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { DefinitionList } from '@/components/common/definition_list';
import { EmptyState } from '@/components/common/empty_state';
import { Meter } from '@/components/common/meter';
import { PageHead } from '@/components/common/page_head';
import { SectionHead } from '@/components/common/section_head';
import { SkeletonRows } from '@/components/common/skeleton';
import { Tag } from '@/components/common/tag';
import { EventRow } from '@/components/events/event_row';
import { ApplyDialog } from '@/components/teams/apply_dialog';
import { RosterPanel } from '@/components/teams/roster_panel';
import { age_range_text } from '@/components/teams/team_card';
import { TeamFormDialog } from '@/components/teams/team_form';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { format_number, text_or_dash } from '@/shared/utils/format';
import { label_of } from '@/shared/utils/format_text';
import { use_auth } from '@/state/auth_context';
import { use_confirm } from '@/state/confirm_context';
import { use_toast } from '@/state/toast_context';
import type { Paged, RosterRow, Team, TeamEvent } from '@/types/api';

export default function TeamDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = use_auth();
  const router = useRouter();
  const toast = use_toast();
  const confirm = use_confirm();
  const [editing, set_editing] = useState(false);
  const [applying, set_applying] = useState(false);
  const team_state = use_async((signal) => api.get<Team>(`/teams/${id}`, undefined, signal), [id]);
  const roster_state = use_async((signal) => api.get<RosterRow[]>(`/teams/${id}/roster`, undefined, signal), [id]);
  const events_state = use_async((signal) => api.page<TeamEvent>('/events', { team_id: id, when: 'upcoming', page_size: 5 }, signal), [id]);

  const admin = user?.role === 'admin';
  const team = team_state.data;
  const can_manage = Boolean(team && user && (admin || (user.role === 'coach' && team.coach_id === user.id)));
  const reload_all = () => {
    team_state.reload();
    roster_state.reload();
  };

  const remove_team = async () => {
    if (!team) return;
    const ok = await confirm({ title: 'Delete Team', message: `Delete ${team.name}? This cannot be undone. Teams with history cannot be deleted.`, confirm_label: 'Delete Team', tone: 'danger' });
    if (!ok) return;
    try {
      await api.del(`/teams/${team.id}`);
      toast.success('Team deleted.');
      router.replace('/teams');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete the team.');
    }
  };

  return (
    <AsyncView state={team_state} skeleton={<SkeletonRows rows={5} />}>
      {(current) => (
        <div className="stack">
          <PageHead
            title={current.name}
            back_href="/teams"
            subtitle={
              <>
                <Tag tone="accent" icon="ball">{current.sport_name}</Tag>
                <Tag tone="neutral">{current.season}</Tag>
                {!current.is_active ? <Tag tone="neutral" icon="ban">Disabled</Tag> : null}
              </>
            }
            actions={
              <>
                {user?.role === 'player' && current.is_active ? (
                  <Button variant="primary" icon="plus" disabled={current.open_slots === 0} disabled_reason="This roster is full." onClick={() => set_applying(true)}>Apply</Button>
                ) : null}
                {can_manage ? <Button icon="edit" short_label="Edit" onClick={() => set_editing(true)}>Edit Team</Button> : null}
                {admin ? <Button variant="danger" icon="trash" short_label="Delete" onClick={remove_team}>Delete Team</Button> : null}
              </>
            }
          />

          <div className="two_col">
            <section className="card">
              <SectionHead title="Team Details" />
              <DefinitionList
                items={[
                  { label: 'Sport', value: current.sport_name },
                  { label: 'Season', value: current.season },
                  { label: 'Division', value: label_of(current.division) },
                  { label: 'Age Range', value: age_range_text(current) },
                  { label: 'Coach', value: text_or_dash(current.coach_name) },
                  { label: 'Home Venue', value: text_or_dash(current.home_venue) },
                  { label: 'Players On Field', value: format_number(current.players_on_field) },
                  { label: 'Jersey Numbers', value: `${current.jersey_min} To ${current.jersey_max}` },
                ]}
              />
            </section>
            <section className="card stack">
              <SectionHead title="Roster Capacity" note={<span>{format_number(current.roster_count)} Of {format_number(current.roster_limit_effective)}</span>} />
              <Meter value={current.roster_count} max={current.roster_limit_effective} label="Roster capacity" />
              <DefinitionList
                items={[
                  { label: 'Open Slots', value: format_number(current.open_slots) },
                  { label: 'Roster Limit', value: current.roster_limit ? `${current.roster_limit} (Team Setting)` : `${current.roster_limit_effective} (Sport Default)` },
                  ...(current.pending_applications !== null ? [{ label: 'Pending Applications', value: format_number(current.pending_applications) }] : []),
                ]}
              />
              {current.description ? <p>{current.description}</p> : null}
              {can_manage && current.pending_applications ? <Button variant="primary" href={`/applications?team_id=${current.id}&status=pending`}>Review Applications</Button> : null}
            </section>
          </div>

          <section className="stack_sm">
            <SectionHead title="Official Roster" />
            <AsyncView state={roster_state} skeleton={<SkeletonRows rows={5} />}>
              {(rows) => <RosterPanel rows={rows} team={current} can_manage={can_manage} can_open_players={user?.role === 'admin' || user?.role === 'coach'} on_changed={reload_all} />}
            </AsyncView>
          </section>

          <section className="card">
            <SectionHead title="Upcoming Events" action={<Button variant="text" href="/events">All Events</Button>} />
            <AsyncView state={events_state} skeleton={<SkeletonRows rows={2} />} is_empty={(page: Paged<TeamEvent>) => page.data.length === 0} empty={<EmptyState icon="calendar" title="No Upcoming Events" body="Practices and games will show here." />}>
              {(page) => page.data.map((event) => <EventRow key={event.id} event={event} is_player={user?.role === 'player'} />)}
            </AsyncView>
          </section>

          {editing ? <TeamFormDialog open team={current} on_close={() => set_editing(false)} on_saved={() => { set_editing(false); reload_all(); }} /> : null}
          {applying ? <ApplyDialog open team={current} on_close={() => set_applying(false)} on_done={() => { set_applying(false); reload_all(); }} /> : null}
        </div>
      )}
    </AsyncView>
  );
}
