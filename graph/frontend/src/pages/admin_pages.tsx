import { useState } from 'react';
import { api, error_message } from '../api/client';
import type { Disease, ListResponse, User } from '../api/types';
import { use_async, use_debounced } from '../api/use_async';
import { CrudPage, type FieldDef } from '../components/data/crud_page';
import { DataTable, type Column } from '../components/data/data_table';
import { Pagination, ErrorState, SkeletonRows } from '../components/ui/states';
import { TextField } from '../components/ui/fields';
import { PickButton } from '../components/ui/pick_button';
import { format_datetime, format_number, humanize } from '../lib/format';
import { use_auth } from '../state/auth';
import { use_meta } from '../state/meta';
import { use_toast } from '../state/toast';

export function UsersPage() {
  const { user } = use_auth();
  const toast = use_toast();
  const list = use_async(() => api.get<{ users: User[] }>('/admin/users'), []);
  const change = async (id: number, role: string) => {
    try {
      await api.patch(`/admin/users/${id}/role`, { role });
      toast.success('Role Updated');
      list.reload();
    } catch (error) {
      toast.error(error_message(error));
      list.reload();
    }
  };
  const columns: Column<User>[] = [
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email', align: 'center' },
    {
      key: 'role',
      header: 'Role',
      align: 'actions',
      plain: true,
      render: (row) => (
        <PickButton
          label={`Role for ${row.name}`}
          icon="shield"
          value={row.role}
          options={['admin', 'tracer', 'viewer'].map((role) => ({ value: role, label: humanize(role) }))}
          on_change={(role) => (row.id === user?.id ? toast.info('You Cannot Change Your Own Role.') : change(row.id, role))}
        />
      ),
    },
  ];
  return (
    <section className="stack">
      <div className="page_head">
        <h2>Users</h2>
      </div>
      <p className="muted">Admins manage everything. Tracers add and edit records. Viewers can only read.</p>
      {list.loading && !list.data ? <SkeletonRows /> : list.error ? <ErrorState error={list.error} on_retry={list.reload} /> : <DataTable rows={list.data?.users ?? []} columns={columns} row_key={(row) => row.id} min_width="36rem" />}
    </section>
  );
}

export function DiseasesPage() {
  const { meta, reload } = use_meta();
  const fields: FieldDef[] = [
    { name: 'name', label: 'Disease Name', kind: 'text' },
    { name: 'code', label: 'Code', kind: 'text' },
    { name: 'transmission', label: 'Transmission', kind: 'select', options: meta?.transmission_modes ?? [] },
    { name: 'base_transmissibility', label: 'Base Transmissibility (0 to 1)', kind: 'number', step: '0.01', initial: 0.3, hint: 'Chance of passing it on after a long close contact.' },
    { name: 'incubation_min_days', label: 'Incubation Min (Days)', kind: 'number', initial: 2 },
    { name: 'incubation_max_days', label: 'Incubation Max (Days)', kind: 'number', initial: 7 },
    { name: 'presymptomatic_days', label: 'Infectious Before Symptoms (Days)', kind: 'number', initial: 2 },
    { name: 'infectious_days', label: 'Infectious After Onset (Days)', kind: 'number', initial: 7 },
    { name: 'quarantine_days', label: 'Quarantine Length (Days)', kind: 'number', initial: 7 },
    { name: 'close_contact_minutes', label: 'Close Contact Minutes', kind: 'number', initial: 15 },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<Disease>[] = [
    { key: 'name', header: 'Disease' },
    { key: 'code', header: 'Code', align: 'center' },
    { key: 'transmission', header: 'Transmission', align: 'center', render: (row) => humanize(row.transmission), plain: true },
    { key: 'incubation', header: 'Incubation', align: 'center', plain: true, render: (row) => `${row.incubation_min_days} to ${row.incubation_max_days} days` },
    { key: 'quarantine_days', header: 'Quarantine', align: 'center', plain: true, render: (row) => `${row.quarantine_days} days` },
    { key: 'base_transmissibility', header: 'Transmissibility', align: 'center', plain: true, render: (row) => format_number(row.base_transmissibility, 2) },
    { key: 'case_count', header: 'Cases', align: 'center', plain: true },
  ];
  return <CrudPage<Disease> title="Diseases" noun="Disease" path="/diseases" columns={columns} fields={fields} min_width="54rem" admin_delete_only on_change={reload} />;
}

interface AuditRow {
  id: number;
  actor_name: string | null;
  action: string;
  target_type: string | null;
  target_id: number | null;
  created_at: string;
}

const AUDIT_PAGE = 25;

export function AuditPage() {
  const [query, set_query] = useState('');
  const [action, set_action] = useState('');
  const [page, set_page] = useState(1);
  const search = use_debounced(query.trim());
  const list = use_async((signal) => api.get<ListResponse<AuditRow>>('/admin/audit_log', { q: search, action, limit: AUDIT_PAGE, offset: (page - 1) * AUDIT_PAGE }, signal), [search, action, page]);
  const columns: Column<AuditRow>[] = [
    { key: 'created_at', header: 'When', align: 'left', plain: true, render: (row) => format_datetime(row.created_at) },
    { key: 'actor_name', header: 'Who', align: 'center', render: (row) => row.actor_name ?? 'System' },
    { key: 'action', header: 'Action', align: 'center', render: (row) => humanize(row.action.replace('.', ' ')) },
    { key: 'target', header: 'Target', align: 'left', render: (row) => (row.target_type ? `${humanize(row.target_type)}${row.target_id ? ` ${row.target_id}` : ''}` : null) },
  ];
  return (
    <section className="stack">
      <div className="page_head">
        <h2>Audit Log</h2>
      </div>
      <div className="toolbar">
        <TextField label="Search Log" value={query} field_class="toolbar_search" onChange={(event) => { set_query(event.target.value); set_page(1); }} />
        <PickButton label="Action" value={action} options={[{ value: '', label: 'All Actions' }, { value: 'create', label: 'Created' }, { value: 'update', label: 'Updated' }, { value: 'delete', label: 'Deleted' }]} on_change={(value) => { set_action(value); set_page(1); }} />
      </div>
      {list.loading && !list.data ? <SkeletonRows /> : list.error && !list.data ? <ErrorState error={list.error} on_retry={list.reload} /> : (
        <>
          <DataTable rows={list.data?.items ?? []} columns={columns} row_key={(row) => row.id} empty_title="No Log Entries" min_width="40rem" />
          <Pagination page={page} page_size={AUDIT_PAGE} total={list.data?.total ?? 0} on_page={set_page} />
        </>
      )}
    </section>
  );
}
