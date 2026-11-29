import { Icon } from '@/components/common/icon';
import { Marquee } from '@/components/common/marquee';
import { SectionHead } from '@/components/common/section_head';
import type { RosterRow } from '@/types/api';

export function LineupChain({ rows }: { rows: RosterRow[] }) {
  if (!rows.length) return null;
  const jersey_of = new Map(rows.map((row) => [row.id, row.jersey_number]));
  const pointer = (id: number | null) => (id === null ? 'Null' : `#${jersey_of.get(id) ?? '?'}`);
  return (
    <section className="card lineup_chain" aria-label="Lineup linked list">
      <SectionHead title="Lineup Linked List" note={<span>{rows.length} Nodes</span>} />
      <p className="lineup_note">
        A linked list is a chain of nodes. Each node holds its data and points to the next node, and in a doubly linked list also to the previous one. Every player on this roster is a node. The lineup order is only these pointers, so moving a player rewires the neighbors and never renumbers anyone.
      </p>
      <div className="chain_scroll">
        <ol className="chain" aria-label="Lineup order from head to tail">
          <li className="chain_end">Head</li>
          {rows.map((row) => (
            <li key={row.id} className="chain_item">
              <span className="chain_link" aria-hidden="true"><Icon name="chevron_right" /><Icon name="chevron_left" /></span>
              <div className="chain_node">
                <span className="chain_node_data"><span className="chain_node_number">#{row.jersey_number}</span><Marquee>{`${row.first_name} ${row.last_name}`}</Marquee></span>
                <span className="chain_node_pointers">
                  <span>Prev {pointer(row.prev_id)}</span>
                  <span>Next {pointer(row.next_id)}</span>
                </span>
              </div>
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
