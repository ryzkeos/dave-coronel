'use client';

import { Marquee } from '@/components/common/marquee';
import { Row } from '@/components/common/row';
import { AsyncView } from '@/components/common/async_view';
import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { EmptyState } from '@/components/common/empty_state';
import { JerseyBadge } from '@/components/common/jersey_badge';
import { Meter } from '@/components/common/meter';
import { PageHead } from '@/components/common/page_head';
import { SectionHead } from '@/components/common/section_head';
import { SkeletonRows } from '@/components/common/skeleton';
import { StatCard } from '@/components/common/stat_card';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { format_number } from '@/shared/utils/format';
import { ROLE_LABELS } from '@/shared/utils/role';
import { use_auth } from '@/state/auth_context';
import type { DashboardData } from '@/types/api';
import Link from 'next/link';

export default function DashboardPage() {
  const { user } = use_auth();
  const state = use_async((signal) => api.get<DashboardData>('/dashboard', undefined, signal), []);
  if (!user) return null;
  return (
    <>
      <PageHead title={`Hello, ${user.display_name.split(' ')[0]}`} raw_title subtitle={`Signed in as ${ROLE_LABELS[user.role]}.`} />
      <AsyncView state={state} skeleton={<SkeletonRows rows={4} />}>
        {(data) => <DashboardBody data={data} />}
      </AsyncView>
    </>
  );
}

function DashboardBody({ data }: { data: DashboardData }) {
  if (data.scope === 'player') {
    const none = !data.active_teams?.length;
    return (
      <div className="stack">
        {none && !data.pending_applications ? <Banner tone="info" action={<Button variant="primary" href="/teams">Browse Teams</Button>}>You are not on a team yet. Apply to join one.</Banner> : null}
        <Row justify="evenly" wrap className="stat_row">
          <StatCard icon="team" label="Active Teams" value={data.active_teams?.length ?? 0} href="/teams" />
          <StatCard icon="clipboard" label="Pending Applications" value={data.pending_applications} href="/applications" />
          <StatCard icon="calendar" label="Upcoming Events" value={data.upcoming_events} href="/events" />
        </Row>
        <section className="card">
          <SectionHead title="My Teams" />
          {none ? (
            <EmptyState icon="team" title="No Team Yet" body="Once a coach approves you, your team shows here." action={<Button variant="primary" href="/teams">Find A Team</Button>} />
          ) : (
            data.active_teams!.map((team) => (
              <div key={team.id} className="list_row">
                <JerseyBadge number={team.jersey_number} />
                <div className="list_row_main">
                  <Link className="list_row_title" href={`/teams/${team.team_id}`}><Marquee>{team.team_name}</Marquee></Link>
                  <span className="list_row_sub"><Marquee>{team.position_name}</Marquee></span>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    );
  }

  if (data.scope === 'viewer') {
    return (
      <Row justify="evenly" wrap className="stat_row">
        <StatCard icon="team" label="Teams" value={data.teams} href="/teams" />
        <StatCard icon="users" label="Rostered Players" value={data.rostered_players} />
        <StatCard icon="calendar" label="Upcoming Events" value={data.upcoming_events} href="/events" />
      </Row>
    );
  }

  return (
    <div className="stack">
      {data.pending_applications ? <Banner tone="warning" action={<Button variant="primary" href="/applications">Review</Button>}>{`${format_number(data.pending_applications)} applications need review.`}</Banner> : null}
      <Row justify="evenly" wrap className="stat_row">
        <StatCard icon="team" label="Teams" value={data.teams} href="/teams" />
        <StatCard icon="users" label="Rostered Players" value={data.rostered_players} />
        <StatCard icon="clipboard" label="Pending Applications" value={data.pending_applications} href="/applications" />
        <StatCard icon="calendar" label="Upcoming Events" value={data.upcoming_events} href="/events" />
        {data.total_players !== null && data.total_players !== undefined ? <StatCard icon="user" label="Registered Players" value={data.total_players} href="/players" /> : null}
      </Row>
      <section className="card">
        <SectionHead title="Roster Capacity" />
        {data.open_slots?.length ? (
          data.open_slots.map((team) => (
            <div key={team.id} className="capacity_row">
              <Link href={`/teams/${team.id}`} className="capacity_name"><Marquee>{team.name}</Marquee></Link>
              <Meter value={team.roster_count} max={team.roster_limit} label={`${team.name} roster capacity`} />
              <span className="capacity_count">{format_number(team.roster_count)} / {format_number(team.roster_limit)}</span>
            </div>
          ))
        ) : (
          <EmptyState icon="team" title="No Teams Yet" body="Create a team to start building a roster." action={<Button variant="primary" href="/teams">Go To Teams</Button>} />
        )}
      </section>
    </div>
  );
}
