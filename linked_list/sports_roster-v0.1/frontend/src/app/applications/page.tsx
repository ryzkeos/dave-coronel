'use client';

import { Row } from '@/components/common/row';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { DataTable, type Column } from '@/components/common/data_table';
import { EmptyState } from '@/components/common/empty_state';
import { IconButton } from '@/components/common/icon_button';
import { PageHead } from '@/components/common/page_head';
import { Pager } from '@/components/common/pager';
import { Segmented } from '@/components/common/segmented';
import { SelectField } from '@/components/common/select_field';
import { SkeletonRows } from '@/components/common/skeleton';
import { StatusTag } from '@/components/common/tag';
import { ApproveDialog, RejectDialog } from '@/components/teams/review_dialogs';
import { PAGE_SIZE } from '@/config/env';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { format_date, text_or_dash } from '@/shared/utils/format';
import { is_staff } from '@/shared/utils/role';
import { use_auth } from '@/state/auth_context';
import { use_confirm } from '@/state/confirm_context';
import { use_toast } from '@/state/toast_context';
import type { Application, Paged, Team } from '@/types/api';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: '', label: 'All' },
];

function ApplicationsContent() {
  const { user } = use_auth();
  const toast = use_toast();
  const confirm = use_confirm();
  const search = useSearchParams();
  const staff = is_staff(user?.role);
  const [status, set_status] = useState(search.get('status') ?? (user?.role === 'player' ? '' : 'pending'));
  const [team_id, set_team_id] = useState(search.get('team_id') ?? '');
  const [page, set_page] = useState(1);
  const [approving, set_approving] = useState<Application | null>(null);
  const [rejecting, set_rejecting] = useState<Application | null>(null);
  const teams = use_async((signal) => (staff ? api.get<Team[]>('/teams', user?.role === 'coach' ? { mine: 1 } : undefined, signal) : Promise.resolve([] as Team[])), [staff, user?.role]);
  const state = use_async((signal) => api.page<Application>('/applications', { status, team_id, page, page_size: PAGE_SIZE }, signal), [status, team_id, page]);

  const withdraw = async (application: Application) => {
    const ok = await confirm({ title: 'Withdraw Application', message: `Withdraw your application to ${application.team_name}?`, confirm_label: 'Withdraw', tone: 'danger' });
    if (!ok) return;
    try {
      await api.post(`/applications/${application.id}/withdraw`);
      toast.success('Application withdrawn.');
      state.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not withdraw the application.');
    }
  };

  const columns: Column<Application>[] = [];
  if (staff) {
    columns.push({ key: 'player', header: 'Player', align: 'left', max_width: '16rem', title: (row) => row.player_name, render: (row) => <Link href={`/players/${row.player_id}`} className="truncate">{row.player_name}</Link> });
    columns.push({ key: 'age', header: 'Age', render: (row) => text_or_dash(row.age) });
  }
  columns.push({ key: 'team', header: 'Team', align: staff ? 'center' : 'left', max_width: '16rem', title: (row) => `${row.team_name} ${row.season}`, render: (row) => <Link href={`/teams/${row.team_id}`} className="truncate">{row.team_name}</Link> });
  columns.push({ key: 'position', header: 'Preferred Position', max_width: '12rem', render: (row) => text_or_dash(row.preferred_position_name) });
  columns.push({ key: 'message', header: staff ? 'Message' : 'Review Note', align: 'left', max_width: '18rem', title: (row) => (staff ? row.message : row.review_note) ?? '', render: (row) => <span className="truncate">{text_or_dash(staff ? row.message : row.review_note)}</span> });
  columns.push({ key: 'submitted', header: 'Submitted', render: (row) => format_date(row.created_at) });
  columns.push({ key: 'status', header: 'Status', render: (row) => <StatusTag status={row.status} /> });
  columns.push({
    key: 'actions',
    header: 'Actions',
    actions: true,
    render: (row) =>
      row.status !== 'pending' ? (
        '-'
      ) : staff ? (
        <>
          <IconButton icon="check" label={`Approve ${row.player_name}`} onClick={() => set_approving(row)} />
          <IconButton icon="x" tone="danger" label={`Reject ${row.player_name}`} onClick={() => set_rejecting(row)} />
        </>
      ) : (
        <IconButton icon="ban" tone="danger" label={`Withdraw application to ${row.team_name}`} onClick={() => withdraw(row)} />
      ),
  });

  return (
    <>
      <PageHead title={staff ? 'Applications' : 'My Applications'} subtitle={staff ? 'Approve or reject players and assign positions.' : 'Track the teams you applied to.'} actions={!staff ? <Button variant="primary" icon="plus" short_label="Apply" href="/teams">Find A Team</Button> : undefined} />
      <Row justify="between" wrap className="toolbar">
        <Segmented label="Status" value={status} options={STATUS_OPTIONS} on_change={(value) => { set_status(value); set_page(1); }} />
        {staff ? <SelectField label="Team" value={team_id} on_change={(value) => { set_team_id(value); set_page(1); }} options={(teams.data ?? []).map((team) => ({ value: String(team.id), label: `${team.name} (${team.season})` }))} empty_label="All Teams" plain /> : null}
      </Row>
      <AsyncView
        state={state}
        skeleton={<SkeletonRows rows={6} />}
        is_empty={(result: Paged<Application>) => result.data.length === 0}
        empty={<EmptyState icon="clipboard" title="No Applications" body={staff ? 'Nothing matches this filter.' : 'Apply to a team to see it here.'} action={!staff ? <Button variant="primary" href="/teams">Find A Team</Button> : undefined} />}
      >
        {(result) => (
          <>
            <DataTable columns={columns} rows={result.data} row_key={(row) => row.id} label="Applications" min_width={staff ? '62rem' : '46rem'} />
            <Pager meta={result.meta} on_change={set_page} />
          </>
        )}
      </AsyncView>
      {approving ? <ApproveDialog open application={approving} on_close={() => set_approving(null)} on_done={() => { set_approving(null); state.reload(); }} /> : null}
      {rejecting ? <RejectDialog open application={rejecting} on_close={() => set_rejecting(null)} on_done={() => { set_rejecting(null); state.reload(); }} /> : null}
    </>
  );
}

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={6} />}>
      <ApplicationsContent />
    </Suspense>
  );
}
