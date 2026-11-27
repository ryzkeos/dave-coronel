'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { DefinitionList } from '@/components/common/definition_list';
import { PageHead } from '@/components/common/page_head';
import { SectionHead } from '@/components/common/section_head';
import { SkeletonRows } from '@/components/common/skeleton';
import { StatusTag, Tag } from '@/components/common/tag';
import { AttendancePanel } from '@/components/events/attendance_panel';
import { EventFormDialog } from '@/components/events/event_form';
import { EventRow } from '@/components/events/event_row';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { format_datetime, text_or_dash } from '@/shared/utils/format';
import { label_of } from '@/shared/utils/format_text';
import { use_auth } from '@/state/auth_context';
import { use_confirm } from '@/state/confirm_context';
import { use_toast } from '@/state/toast_context';
import type { Team, TeamEvent } from '@/types/api';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = use_auth();
  const router = useRouter();
  const toast = use_toast();
  const confirm = use_confirm();
  const [editing, set_editing] = useState(false);
  const state = use_async((signal) => api.get<TeamEvent>(`/events/${id}`, undefined, signal), [id]);
  const teams = use_async((signal) => (state.data?.can_manage ? api.get<Team[]>('/teams', user?.role === 'coach' ? { mine: 1 } : undefined, signal) : Promise.resolve([] as Team[])), [state.data?.can_manage, user?.role]);

  const remove = async (event: TeamEvent) => {
    const ok = await confirm({ title: 'Delete Event', message: `Delete ${event.title}?`, confirm_label: 'Delete Event', tone: 'danger' });
    if (!ok) return;
    try {
      await api.del(`/events/${event.id}`);
      toast.success('Event deleted.');
      router.replace('/events');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete the event.');
    }
  };

  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={5} />}>
      {(event) => (
        <>
          <PageHead
            title={event.title}
            raw_title
            back_href="/events"
            subtitle={
              <>
                <Tag tone="accent">{event.type}</Tag>
                <StatusTag status={event.status} />
              </>
            }
            actions={event.can_manage ? <><Button icon="edit" short_label="Edit" onClick={() => set_editing(true)}>Edit Event</Button><Button variant="danger" icon="trash" short_label="Delete" onClick={() => remove(event)}>Delete Event</Button></> : undefined}
          />
          {user?.role === 'player' ? <section className="card list_box"><EventRow event={event} is_player /></section> : null}
          <section className="card">
            <SectionHead title="Event Details" />
            <DefinitionList
              items={[
                { label: 'Team', value: <Link href={`/teams/${event.team_id}`} className="truncate">{event.team_name}</Link> },
                { label: 'Sport', value: event.sport_name },
                { label: 'Starts', value: format_datetime(event.start_at) },
                { label: 'Ends', value: format_datetime(event.end_at) },
                { label: 'Location', value: text_or_dash(event.location) },
                ...(event.type === 'game'
                  ? [
                      { label: 'Opponent', value: text_or_dash(event.opponent) },
                      { label: 'Home Or Away', value: event.home_away ? label_of(event.home_away) : '-' },
                      { label: 'Score', value: event.score_for !== null && event.score_against !== null ? `${event.score_for} - ${event.score_against}` : '-' },
                    ]
                  : []),
                { label: 'Description', value: text_or_dash(event.description) },
              ]}
            />
          </section>
          {event.can_manage ? <AttendancePanel event_id={event.id} /> : null}
          {editing ? <EventFormDialog open event={event} teams={teams.data ?? []} on_close={() => set_editing(false)} on_saved={() => { set_editing(false); state.reload(); }} /> : null}
        </>
      )}
    </AsyncView>
  );
}
