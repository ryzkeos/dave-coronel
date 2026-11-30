'use client';

import { Marquee } from '@/components/common/marquee';
import Link from 'next/link';
import { useState } from 'react';
import { IconButton } from '@/components/common/icon_button';
import { Segmented } from '@/components/common/segmented';
import { StatusTag, Tag } from '@/components/common/tag';
import { api } from '@/services/api';
import { event_day_parts, format_time } from '@/shared/utils/format';
import { label_of } from '@/shared/utils/format_text';
import { RSVP_OPTIONS } from '@/shared/utils/options';
import { use_toast } from '@/state/toast_context';
import type { Rsvp, TeamEvent } from '@/types/api';

type Props = { event: TeamEvent; is_player: boolean; on_edit?: (event: TeamEvent) => void; on_delete?: (event: TeamEvent) => void };

export function EventRow({ event, is_player, on_edit, on_delete }: Props) {
  const toast = use_toast();
  const [rsvp, set_rsvp] = useState<Rsvp | null>(event.my_rsvp);
  const day = event_day_parts(event.start_at);
  const closed = event.status === 'cancelled' || event.end_at < new Date().toISOString();
  const detail = [event.opponent ? `${event.home_away ? label_of(event.home_away) : 'Versus'} ${event.opponent}` : null, event.location].filter(Boolean).join(', ');
  const score = event.score_for !== null && event.score_against !== null ? `${event.score_for} - ${event.score_against}` : null;

  const reply = async (value: Rsvp) => {
    const previous = rsvp;
    set_rsvp(value);
    try {
      await api.put(`/events/${event.id}/rsvp`, { rsvp: value });
    } catch (error) {
      set_rsvp(previous);
      toast.error(error instanceof Error ? error.message : 'Could not save your reply.');
    }
  };

  return (
    <article className="event_row">
      <span className="event_date" aria-hidden="true">
        <span className="event_date_day">{day.day}</span>
        <span className="event_date_month">{day.month}</span>
      </span>
      <div className="event_main">
        <div className="event_title">
          <Link href={`/events/${event.id}`} className="event_title_link"><Marquee>{event.title}</Marquee></Link>
          <Tag tone="accent">{event.type}</Tag>
          {event.status !== 'scheduled' ? <StatusTag status={event.status} /> : null}
          {score ? <Tag tone="neutral">{score}</Tag> : null}
        </div>
        <span className="event_meta"><Marquee>{event.team_name}</Marquee></span>
        <span className="event_meta"><Marquee>{`${format_time(event.start_at)} To ${format_time(event.end_at)}${detail ? `, ${detail}` : ''}`}</Marquee></span>
      </div>
      <div className="event_side">
        {is_player && event.can_rsvp && !closed ? <Segmented label="Your reply" value={(rsvp ?? '') as Rsvp} options={RSVP_OPTIONS} on_change={reply} /> : null}
        {is_player && event.can_rsvp && rsvp && closed ? <StatusTag status={rsvp} /> : null}
        {event.can_manage && on_edit ? <IconButton icon="edit" label={`Edit ${event.title}`} onClick={() => on_edit(event)} /> : null}
        {event.can_manage && on_delete ? <IconButton icon="trash" tone="danger" label={`Delete ${event.title}`} onClick={() => on_delete(event)} /> : null}
      </div>
    </article>
  );
}
