'use client';

import { useEffect, useState } from 'react';
import { Avatar } from '@/components/common/avatar';
import { Marquee } from '@/components/common/marquee';
import type { RosterRow } from '@/types/api';

export const SPOTLIGHT_MS = 5000;

export function use_spotlight(count: number) {
  const [index, set_index] = useState(0);
  const current = count ? index % count : 0;
  useEffect(() => {
    if (count < 2) return;
    const timer = setTimeout(() => set_index((value) => (value + 1) % count), SPOTLIGHT_MS);
    return () => clearTimeout(timer);
  }, [current, count]);
  return current;
}

export function LineupSpotlight({ rows, index }: { rows: RosterRow[]; index: number }) {
  const row = rows[index];
  if (!row) return null;
  const name = `${row.first_name} ${row.last_name}`;
  const tag = index === 0 ? 'Starting Lineup' : index === rows.length - 1 ? 'Last Up' : 'On The Field';
  return (
    <section className="spotlight" aria-label="Lineup highlight" aria-live="off">
      <span className="spotlight_number" aria-hidden="true">{row.jersey_number}</span>
      <div className="spotlight_art" key={`art_${row.id}`}>
        <Avatar name={name} src={row.photo_url} size="xl" />
      </div>
      <div className="spotlight_body" key={`body_${row.id}`}>
        <span className="spotlight_tag">{tag}</span>
        <h3 className="spotlight_name"><Marquee>{name}</Marquee></h3>
        <div className="spotlight_meta"><strong>#{row.jersey_number}</strong><span>{row.position_name}</span></div>
      </div>
      <div className="spotlight_bar" aria-hidden="true"><span key={`bar_${row.id}_${index}`} data-running={rows.length > 1} /></div>
    </section>
  );
}
