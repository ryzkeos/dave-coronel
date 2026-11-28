'use client';

import { Row } from '@/components/common/row';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { CheckField } from '@/components/common/check_field';
import { EmptyState } from '@/components/common/empty_state';
import { PageHead } from '@/components/common/page_head';
import { SelectField } from '@/components/common/select_field';
import { SkeletonCards } from '@/components/common/skeleton';
import { TeamCard } from '@/components/teams/team_card';
import { TeamFormDialog } from '@/components/teams/team_form';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { use_sports } from '@/shared/hooks/use_sports';
import { use_auth } from '@/state/auth_context';
import type { Team } from '@/types/api';

export default function TeamsPage() {
  const { user } = use_auth();
  const router = useRouter();
  const [sport_id, set_sport_id] = useState('');
  const [show_all, set_show_all] = useState(false);
  const [creating, set_creating] = useState(false);
  const { sport_options } = use_sports();
  const admin = user?.role === 'admin';
  const state = use_async((signal) => api.get<Team[]>('/teams', { sport_id, all: admin && show_all ? 1 : undefined }, signal), [sport_id, show_all, admin]);

  return (
    <>
      <PageHead title="Teams" subtitle="Browse official team rosters." actions={admin ? <Button variant="primary" icon="plus" short_label="New" onClick={() => set_creating(true)}>New Team</Button> : undefined} />
      <Row justify="between" wrap className="toolbar">
        <SelectField label="Sport" value={sport_id} on_change={set_sport_id} options={sport_options} empty_label="All Sports" plain />
        {admin ? <CheckField label="Show Disabled Teams" checked={show_all} on_change={set_show_all} boxed /> : null}
      </Row>
      <AsyncView
        state={state}
        skeleton={<SkeletonCards />}
        is_empty={(teams) => teams.length === 0}
        empty={<EmptyState icon="team" title="No Teams Found" body={admin ? 'Create the first team to start a roster.' : 'No teams match this filter yet.'} action={admin ? <Button variant="primary" icon="plus" onClick={() => set_creating(true)}>New Team</Button> : undefined} />}
      >
        {(teams) => (
          <Row justify="center" wrap className="card_grid">
            {teams.map((team) => <TeamCard key={team.id} team={team} />)}
          </Row>
        )}
      </AsyncView>
      {creating ? <TeamFormDialog open on_close={() => set_creating(false)} on_saved={(team) => router.push(`/teams/${team.id}`)} /> : null}
    </>
  );
}
