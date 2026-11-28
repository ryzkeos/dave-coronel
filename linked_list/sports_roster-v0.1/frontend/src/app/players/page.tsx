'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AsyncView } from '@/components/common/async_view';
import { Avatar } from '@/components/common/avatar';
import { DataTable, type Column } from '@/components/common/data_table';
import { EmptyState } from '@/components/common/empty_state';
import { PageHead } from '@/components/common/page_head';
import { Pager } from '@/components/common/pager';
import { FilterPanel, SearchBar } from '@/components/common/search_bar';
import { SelectField } from '@/components/common/select_field';
import { SkeletonRows } from '@/components/common/skeleton';
import { Tag } from '@/components/common/tag';
import { RoleGate } from '@/components/auth/role_gate';
import { PAGE_SIZE } from '@/config/env';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { use_debounced } from '@/shared/hooks/use_debounced';
import { use_sports } from '@/shared/hooks/use_sports';
import { full_name, text_or_dash } from '@/shared/utils/format';
import { label_of } from '@/shared/utils/format_text';
import type { Paged, PlayerListRow } from '@/types/api';

const STATE_OPTIONS = [
  { value: 'rostered', label: 'On A Roster' },
  { value: 'free', label: 'Not On A Roster' },
  { value: 'pending', label: 'Has Pending Application' },
];

const columns: Column<PlayerListRow>[] = [
  {
    key: 'name',
    header: 'Player',
    align: 'left',
    max_width: '18rem',
    title: (row) => full_name(row.first_name, row.last_name, row.middle_name),
    render: (row) => (
      <>
        <Avatar name={full_name(row.first_name, row.last_name)} src={row.photo_url} size="sm" />
        <Link href={`/players/${row.id}`} className="truncate">{full_name(row.first_name, row.last_name, row.middle_name)}</Link>
      </>
    ),
  },
  { key: 'age', header: 'Age', render: (row) => text_or_dash(row.age) },
  { key: 'sex', header: 'Sex', render: (row) => label_of(row.sex) },
  { key: 'sport', header: 'Preferred Sport', max_width: '12rem', render: (row) => text_or_dash(row.preferred_sport_name) },
  { key: 'position', header: 'Preferred Position', max_width: '12rem', render: (row) => text_or_dash(row.preferred_position_name) },
  { key: 'teams', header: 'Current Teams', max_width: '16rem', align: 'left', render: (row) => <span className="truncate">{text_or_dash(row.current_teams)}</span>, title: (row) => row.current_teams ?? '' },
  { key: 'pending', header: 'Applications', render: (row) => (row.pending_applications ? <Tag tone="warning" icon="clock">{`${row.pending_applications} pending`}</Tag> : '-') },
  { key: 'actions', header: 'Actions', actions: true, render: (row) => <Link href={`/players/${row.id}`} aria-label={`Open ${row.first_name} ${row.last_name}`} className="icon_btn" title="Open Profile"><svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></Link> },
];

export default function PlayersPage() {
  const [search, set_search] = useState('');
  const [filters_open, set_filters_open] = useState(false);
  const [draft, set_draft] = useState({ sport_id: '', state: '' });
  const [applied, set_applied] = useState({ sport_id: '', state: '' });
  const [page, set_page] = useState(1);
  const debounced = use_debounced(search);
  const { sport_options } = use_sports();
  const state = use_async(
    (signal) => api.page<PlayerListRow>('/players', { q: debounced, sport_id: applied.sport_id, state: applied.state, page, page_size: PAGE_SIZE }, signal),
    [debounced, applied.sport_id, applied.state, page],
  );

  return (
    <RoleGate roles={['admin', 'coach']}>
      <PageHead title="Players" subtitle="Everyone who registered or applied to your teams." />
      <SearchBar label="Search Players" value={search} on_change={(value) => { set_search(value); set_page(1); }} filters_open={filters_open} on_toggle_filters={() => set_filters_open((open) => !open)} filter_panel_id="player_filters" />
      <FilterPanel
        id="player_filters"
        open={filters_open}
        on_apply={() => { set_applied(draft); set_page(1); }}
        on_clear={() => { set_draft({ sport_id: '', state: '' }); set_applied({ sport_id: '', state: '' }); set_page(1); }}
      >
        <SelectField label="Preferred Sport" value={draft.sport_id} on_change={(value) => set_draft({ ...draft, sport_id: value })} options={sport_options} empty_label="All Sports" grow plain />
        <SelectField label="Roster State" value={draft.state} on_change={(value) => set_draft({ ...draft, state: value })} options={STATE_OPTIONS} empty_label="Any State" grow plain />
      </FilterPanel>
      <AsyncView
        state={state}
        skeleton={<SkeletonRows rows={6} />}
        is_empty={(result: Paged<PlayerListRow>) => result.data.length === 0}
        empty={<EmptyState icon="users" title="No Players Found" body="Try a different search or clear the filters." />}
      >
        {(result) => (
          <>
            <DataTable columns={columns} rows={result.data} row_key={(row) => row.id} label="Players" min_width="62rem" />
            <Pager meta={result.meta} on_change={set_page} />
          </>
        )}
      </AsyncView>
    </RoleGate>
  );
}

