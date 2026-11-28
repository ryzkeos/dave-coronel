'use client';

import { useState } from 'react';
import { RoleGate } from '@/components/auth/role_gate';
import { UserDialog, ResetPasswordDialog } from '@/components/auth/user_dialogs';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { DataTable, type Column } from '@/components/common/data_table';
import { EmptyState } from '@/components/common/empty_state';
import { IconButton } from '@/components/common/icon_button';
import { PageHead } from '@/components/common/page_head';
import { Pager } from '@/components/common/pager';
import { FilterPanel, SearchBar } from '@/components/common/search_bar';
import { SelectField } from '@/components/common/select_field';
import { SkeletonRows } from '@/components/common/skeleton';
import { StatusTag, Tag } from '@/components/common/tag';
import { PAGE_SIZE } from '@/config/env';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { use_debounced } from '@/shared/hooks/use_debounced';
import { format_datetime } from '@/shared/utils/format';
import { ROLE_FILTER_OPTIONS } from '@/shared/utils/options';
import { ROLE_LABELS } from '@/shared/utils/role';
import { use_auth } from '@/state/auth_context';
import type { ManagedUser, Paged } from '@/types/api';

type Dialog = { kind: 'edit'; user?: ManagedUser } | { kind: 'password'; user: ManagedUser };

export default function UsersPage() {
  const { user: me } = use_auth();
  const [search, set_search] = useState('');
  const [filters_open, set_filters_open] = useState(false);
  const [draft_role, set_draft_role] = useState('');
  const [role, set_role] = useState('');
  const [page, set_page] = useState(1);
  const [dialog, set_dialog] = useState<Dialog | null>(null);
  const debounced = use_debounced(search);
  const state = use_async((signal) => api.page<ManagedUser>('/users', { q: debounced, role, page, page_size: PAGE_SIZE }, signal), [debounced, role, page]);

  const columns: Column<ManagedUser>[] = [
    { key: 'name', header: 'Name', align: 'left', max_width: '16rem', title: (row) => row.display_name, render: (row) => <span className="truncate">{row.display_name}</span> },
    { key: 'email', header: 'Email', align: 'left', max_width: '20rem', title: (row) => row.email, render: (row) => <span className="truncate">{row.email}</span> },
    { key: 'role', header: 'Role', render: (row) => <Tag tone="accent" icon={row.role === 'admin' ? 'shield' : 'user'}>{ROLE_LABELS[row.role]}</Tag> },
    { key: 'status', header: 'Status', render: (row) => <StatusTag status={row.is_active ? 'active' : 'disabled'} /> },
    { key: 'last', header: 'Last Sign In', render: (row) => format_datetime(row.last_login_at) },
    {
      key: 'actions',
      header: 'Actions',
      actions: true,
      render: (row) => (
        <>
          <IconButton icon="edit" label={`Edit ${row.display_name}`} onClick={() => set_dialog({ kind: 'edit', user: row })} />
          <IconButton icon="key" label={`Reset password for ${row.display_name}`} onClick={() => set_dialog({ kind: 'password', user: row })} />
        </>
      ),
    },
  ];

  const done = () => {
    set_dialog(null);
    state.reload();
  };

  return (
    <RoleGate roles={['admin']}>
      <PageHead title="Users" subtitle="Manage staff accounts and access." actions={<Button variant="primary" icon="plus" short_label="New" onClick={() => set_dialog({ kind: 'edit' })}>New User</Button>} />
      <SearchBar label="Search Users" value={search} on_change={(value) => { set_search(value); set_page(1); }} filters_open={filters_open} on_toggle_filters={() => set_filters_open((open) => !open)} filter_panel_id="user_filters" />
      <FilterPanel id="user_filters" open={filters_open} on_apply={() => { set_role(draft_role); set_page(1); }} on_clear={() => { set_draft_role(''); set_role(''); set_page(1); }}>
        <SelectField label="Role" value={draft_role} on_change={set_draft_role} options={ROLE_FILTER_OPTIONS} empty_label="All Roles" grow plain />
      </FilterPanel>
      <AsyncView state={state} skeleton={<SkeletonRows rows={6} />} is_empty={(result: Paged<ManagedUser>) => result.data.length === 0} empty={<EmptyState icon="users" title="No Users Found" body="Try a different search or clear the filters." />}>
        {(result) => (
          <>
            <DataTable columns={columns} rows={result.data} row_key={(row) => row.id} label="Users" min_width="58rem" />
            <Pager meta={result.meta} on_change={set_page} />
          </>
        )}
      </AsyncView>
      {dialog?.kind === 'edit' ? <UserDialog user={dialog.user} own_id={me?.id ?? 0} on_close={() => set_dialog(null)} on_saved={done} /> : null}
      {dialog?.kind === 'password' ? <ResetPasswordDialog user={dialog.user} on_close={() => set_dialog(null)} /> : null}
    </RoleGate>
  );
}
