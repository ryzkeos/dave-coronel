import { Row } from '@/components/common/row';
import Link from 'next/link';
import { Marquee } from '@/components/common/marquee';
import { Meter } from '@/components/common/meter';
import { Tag } from '@/components/common/tag';
import { format_number } from '@/shared/utils/format';
import { label_of } from '@/shared/utils/format_text';
import type { Team } from '@/types/api';

export function age_range_text(team: Pick<Team, 'min_age' | 'max_age'>) {
  if (team.min_age && team.max_age) return `${team.min_age} to ${team.max_age} years`;
  if (team.min_age) return `${team.min_age}+ years`;
  if (team.max_age) return `Up to ${team.max_age} years`;
  return 'Any age';
}

export function TeamCard({ team }: { team: Team }) {
  return (
    <Link href={`/teams/${team.id}`} className="card team_card" aria-label={`${team.name}, ${team.sport_name}, ${team.season}`}>
      <div className="team_card_top">
        <span className="team_card_title"><Marquee>{team.name}</Marquee></span>
        {!team.is_active ? <Tag tone="neutral" icon="ban">Disabled</Tag> : null}
      </div>
      <Row justify="evenly" wrap className="team_card_tags">
        <Tag tone="accent" icon="ball">{team.sport_name}</Tag>
        <Tag tone="neutral">{team.season}</Tag>
        <Tag tone="neutral" icon="users">{label_of(team.division)}</Tag>
        {team.pending_applications ? <Tag tone="warning" icon="clock">{`${team.pending_applications} pending`}</Tag> : null}
      </Row>
      <Meter value={team.roster_count} max={team.roster_limit_effective} label="Roster capacity" />
      <div className="team_card_meta">
        <span><Marquee>{`${format_number(team.roster_count)} Of ${format_number(team.roster_limit_effective)} Players`}</Marquee></span>
        <span><Marquee>{team.open_slots > 0 ? `${format_number(team.open_slots)} Open` : 'Full'}</Marquee></span>
      </div>
      <div className="team_card_meta">
        <span><Marquee>{`Coach: ${team.coach_name ?? '-'}`}</Marquee></span>
        <span><Marquee>{age_range_text(team)}</Marquee></span>
      </div>
      {team.description ? <p className="team_card_desc"><Marquee>{team.description}</Marquee></p> : null}
    </Link>
  );
}
