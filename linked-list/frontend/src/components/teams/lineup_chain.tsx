'use client';

import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/common/avatar';
import { IconButton } from '@/components/common/icon_button';
import { Marquee } from '@/components/common/marquee';
import { Row } from '@/components/common/row';
import { SectionHead } from '@/components/common/section_head';
import { Icon } from '@/components/common/icon';
import type { RosterRow } from '@/types/api';

const STEP_MS = 5000;

export function LineupChain({ rows }: { rows: RosterRow[] }) {
  const [index, set_index] = useState(0);
  const [playing, set_playing] = useState(true);
  const [run, set_run] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const count = rows.length;
  const current = Math.min(index, Math.max(count - 1, 0));
  const auto = playing && count > 1;

  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => set_index((value) => (value + 1) % count), STEP_MS);
    return () => clearTimeout(timer);
  }, [auto, current, run, count]);

  useEffect(() => {
    const box = scroller.current;
    const node = box?.querySelector<HTMLElement>('[data-current="true"]');
    if (!box || !node) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ left: node.offsetLeft - (box.clientWidth - node.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  }, [current]);

  if (!count) return null;
  const jersey_of = new Map(rows.map((row) => [row.id, row.jersey_number]));
  const pointer = (id: number | null) => (id === null ? 'Null' : `#${jersey_of.get(id) ?? '?'}`);
  const go = (to: number) => {
    set_index((to + count) % count);
    set_run((value) => value + 1);
  };
  const row = rows[current];
  const name = `${row.first_name} ${row.last_name}`;
  const label = current === 0 ? 'Head Of The Lineup' : current === count - 1 ? 'Tail Of The Lineup' : `Node ${current + 1} Of ${count}`;

  return (
    <section className="card lineup_chain" aria-label="Lineup linked list">
      <SectionHead title="Lineup Linked List" note={<span>{count} Nodes</span>} />
      <div className="player">
        <div className="player_art" key={`art_${row.id}`}>
          <Avatar name={name} src={row.photo_url} size="xl" />
          <span className="player_number">#{row.jersey_number}</span>
        </div>
        <div className="player_body" key={`body_${row.id}`}>
          <span className="player_label">{label}</span>
          <h3 className="player_name"><Marquee>{name}</Marquee></h3>
          <span className="player_meta"><Marquee>{`${row.position_name}, Prev ${pointer(row.prev_id)}, Next ${pointer(row.next_id)}`}</Marquee></span>
        </div>
        <div className="player_bar" aria-hidden="true">
          <span key={`${current}_${run}_${auto}`} className="player_bar_fill" data-running={auto} />
        </div>
        <Row justify="evenly" className="player_controls">
          <IconButton icon="skip_prev" label="Previous player" onClick={() => go(current - 1)} />
          <IconButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause lineup' : 'Play lineup'} onClick={() => { set_playing(!playing); set_run((value) => value + 1); }} />
          <IconButton icon="skip_next" label="Next player" onClick={() => go(current + 1)} />
        </Row>
      </div>
      <div className="chain_scroll" ref={scroller}>
        <ol className="chain" aria-label="Lineup order from head to tail">
          <li className="chain_end">Head</li>
          {rows.map((item, position) => (
            <li key={item.id} className="chain_item">
              <span className="chain_link" aria-hidden="true"><Icon name="chevron_right" /><Icon name="chevron_left" /></span>
              <button type="button" className="chain_node" data-current={position === current} aria-current={position === current} onClick={() => go(position)}>
                <span className="chain_node_data"><span className="chain_node_number">#{item.jersey_number}</span><Marquee>{`${item.first_name} ${item.last_name}`}</Marquee></span>
                <span className="chain_node_pointers">
                  <span>Prev {pointer(item.prev_id)}</span>
                  <span>Next {pointer(item.next_id)}</span>
                </span>
              </button>
            </li>
          ))}
          <li className="chain_item">
            <span className="chain_link" aria-hidden="true"><Icon name="chevron_right" /></span>
            <span className="chain_end">Null</span>
          </li>
        </ol>
      </div>
    </section>
  );
}
