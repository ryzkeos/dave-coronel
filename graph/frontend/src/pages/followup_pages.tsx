import { useState, type FormEvent } from 'react';
import { Row } from '../components/ui/row';
import { Link } from 'react-router-dom';
import { api, error_message, field_errors } from '../api/client';
import type { AlertItem, ListResponse } from '../api/types';
import { use_async } from '../api/use_async';
import { Tag } from '../components/data/badges';
import { CrudPage, type FieldDef } from '../components/data/crud_page';
import { DataTable, type Column } from '../components/data/data_table';
import { Button, IconButton } from '../components/ui/button';
import { DateTimeField } from '../components/ui/date_fields';
import { SelectField, TextAreaField, TextField } from '../components/ui/fields';
import { Modal } from '../components/ui/modal';
import { PickButton } from '../components/ui/pick_button';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { format_date, format_datetime, format_relative, from_local_input, humanize, now_local_input } from '../lib/format';
import { use_auth } from '../state/auth';
import { use_meta } from '../state/meta';
import { use_toast } from '../state/toast';

interface Quarantine {
  id: number;
  person_id: number;
  person_name: string;
  barangay: string;
  kind: string;
  location: string;
  start_date: string;
  end_date: string;
  status: string;
  days_left: number;
  last_checkin: string | null;
  last_checkin_status: string | null;
}

interface Checkin {
  id: number;
  checked_at: string;
  temperature_c: number | null;
  symptoms: string;
  status: string;
  notes: string;
}

function CheckinDialog({ item, on_close, on_saved }: { item: Quarantine; on_close: () => void; on_saved: () => void }) {
  const { meta } = use_meta();
  const { user } = use_auth();
  const toast = use_toast();
  const list = use_async(() => api.get<{ items: Checkin[] }>(`/quarantine/${item.id}/checkins`), [item.id]);
  const [checked_at, set_checked_at] = useState(now_local_input());
  const [temperature, set_temperature] = useState('');
  const [symptoms, set_symptoms] = useState('');
  const [status, set_status] = useState('ok');
  const [notes, set_notes] = useState('');
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [busy, set_busy] = useState(false);
  const can_write = user?.role !== 'viewer';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    set_busy(true);
    set_errors({});
    try {
      await api.post(`/quarantine/${item.id}/checkins`, {
        checked_at: from_local_input(checked_at) ?? '',
        temperature_c: temperature === '' ? null : Number(temperature),
        symptoms: symptoms.trim(),
        status,
        notes: notes.trim(),
      });
      toast.success('Check In Saved');
      set_temperature('');
      set_symptoms('');
      set_notes('');
      set_status('ok');
      list.reload();
      on_saved();
      window.dispatchEvent(new Event('alerts_changed'));
    } catch (error) {
      const found = field_errors(error);
      set_errors(found);
      if (Object.keys(found).length === 0) toast.error(error_message(error));
    } finally {
      set_busy(false);
    }
  };

  const columns: Column<Checkin>[] = [
    { key: 'checked_at', header: 'When', align: 'left', plain: true, render: (row) => format_datetime(row.checked_at) },
    { key: 'temperature_c', header: 'Temp', align: 'center', plain: true, render: (row) => (row.temperature_c === null ? 'Not Set' : `${row.temperature_c.toFixed(1)} C`) },
    { key: 'status', header: 'Status', align: 'center', render: (row) => <Tag value={row.status} /> },
    { key: 'symptoms', header: 'Symptoms', align: 'center' },
  ];

  return (
    <Modal open wide title={`Check Ins: ${item.person_name}`} on_close={on_close}>
      <div className="stack">
        {can_write ? (
          <form className="form_grid" onSubmit={submit} noValidate>
            <DateTimeField label="Checked" value={checked_at} error={errors.checked_at} on_change={set_checked_at} />
            <TextField label="Temperature (C)" type="number" step="0.1" inputMode="decimal" value={temperature} error={errors.temperature_c} onChange={(event) => set_temperature(event.target.value)} />
            <SelectField label="Status" value={status} onChange={(event) => set_status(event.target.value)}>
              {(meta?.checkin_statuses ?? ['ok']).map((option) => (
                <option key={option} value={option}>
                  {humanize(option)}
                </option>
              ))}
            </SelectField>
            <TextField label="Symptoms" value={symptoms} error={errors.symptoms} onChange={(event) => set_symptoms(event.target.value)} />
            <div className="form_full">
              <TextAreaField label="Notes" rows={2} value={notes} onChange={(event) => set_notes(event.target.value)} />
            </div>
            <Row justify="between" className="form_full">
              <Button variant="primary" type="submit" loading={busy}>
                Save Check In
              </Button>
            </Row>
          </form>
        ) : null}
        {list.loading && !list.data ? <SkeletonRows count={3} /> : list.error ? <ErrorState error={list.error} on_retry={list.reload} /> : <DataTable rows={list.data?.items ?? []} columns={columns} row_key={(row) => row.id} empty_title="No Check Ins Yet" empty_body="Daily check ins will show here." min_width="30rem" />}
      </div>
    </Modal>
  );
}

export function QuarantinePage() {
  const { meta } = use_meta();
  const [open_item, set_open_item] = useState<Quarantine | null>(null);
  const [version, set_version] = useState(0);
  const fields: FieldDef[] = [
    { name: 'person_id', label: 'Person', kind: 'ref', ref: 'people' },
    { name: 'case_id', label: 'Linked Case', kind: 'ref', ref: 'cases', nullable: true },
    { name: 'kind', label: 'Type', kind: 'select', options: meta?.quarantine_kinds ?? [] },
    { name: 'location', label: 'Location', kind: 'select', options: meta?.quarantine_locations ?? [] },
    { name: 'start_date', label: 'Start Date', kind: 'date', initial: 'today' },
    { name: 'end_date', label: 'End Date', kind: 'date', initial: 'today+7' },
    { name: 'status', label: 'Status', kind: 'select', options: meta?.quarantine_statuses ?? [] },
    { name: 'reason', label: 'Reason', kind: 'text', full: true },
  ];
  const columns: Column<Quarantine>[] = [
    { key: 'person_name', header: 'Person', render: (row) => <Link to={`/registry/people/${row.person_id}`}>{row.person_name}</Link>, plain: true },
    { key: 'kind', header: 'Type', align: 'center', render: (row) => humanize(row.kind), plain: true },
    { key: 'status', header: 'Status', align: 'center', render: (row) => <Tag value={row.status} /> },
    { key: 'period', header: 'Period', align: 'center', plain: true, render: (row) => `${format_date(row.start_date)} to ${format_date(row.end_date)}` },
    { key: 'days_left', header: 'Days Left', align: 'center', plain: true, render: (row) => (row.status === 'active' ? Math.max(0, row.days_left) : 'None') },
    { key: 'last_checkin', header: 'Last Check In', align: 'center', plain: true, render: (row) => (row.last_checkin ? format_relative(row.last_checkin) : 'None Yet') },
    { key: 'last_checkin_status', header: 'Check In Status', align: 'center', render: (row) => (row.last_checkin_status ? <Tag value={row.last_checkin_status} /> : null) },
  ];
  return (
    <>
      <CrudPage<Quarantine>
        key={version}
        title="Quarantine and Isolation"
        noun="Record"
        path="/quarantine"
        columns={columns}
        fields={fields}
        min_width="62rem"
        search_label="Search Records"
        row_actions={(row) => <IconButton icon="thermo" label="Check Ins" onClick={() => set_open_item(row)} />}
        filters={[
          { param: 'status', label: 'Status', options: meta?.quarantine_statuses ?? [], all_label: 'All Statuses' },
          { param: 'kind', label: 'Type', options: meta?.quarantine_kinds ?? [], all_label: 'All Types' },
        ]}
      />
      {open_item ? <CheckinDialog item={open_item} on_close={() => set_open_item(null)} on_saved={() => set_version((value) => value + 1)} /> : null}
    </>
  );
}

interface Task {
  id: number;
  person_id: number;
  person_name: string;
  kind: string;
  title: string;
  due_date: string;
  status: string;
  assignee_name: string | null;
}

export function TasksPage() {
  const { meta } = use_meta();
  const fields: FieldDef[] = [
    { name: 'person_id', label: 'Person', kind: 'ref', ref: 'people' },
    { name: 'case_id', label: 'Linked Case', kind: 'ref', ref: 'cases', nullable: true },
    { name: 'kind', label: 'Task Type', kind: 'select', options: meta?.task_kinds ?? [] },
    { name: 'title', label: 'Title', kind: 'text', full: true },
    { name: 'due_date', label: 'Due Date', kind: 'date', initial: 'today+1' },
    { name: 'status', label: 'Status', kind: 'select', options: meta?.task_statuses ?? [] },
    { name: 'assigned_to', label: 'Assigned To', kind: 'ref', ref: 'staff', nullable: true },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<Task>[] = [
    { key: 'title', header: 'Task' },
    { key: 'person_name', header: 'Person', align: 'center', render: (row) => <Link to={`/registry/people/${row.person_id}`}>{row.person_name}</Link>, plain: true },
    { key: 'kind', header: 'Type', align: 'center', render: (row) => humanize(row.kind), plain: true },
    { key: 'due_date', header: 'Due', align: 'center', plain: true, render: (row) => format_date(row.due_date) },
    { key: 'status', header: 'Status', align: 'center', render: (row) => <Tag value={row.status} /> },
    { key: 'assignee_name', header: 'Assigned To', align: 'center' },
  ];
  return (
    <CrudPage<Task>
      title="Follow Up Tasks"
      noun="Task"
      path="/tasks"
      columns={columns}
      fields={fields}
      min_width="56rem"
      search_label="Search Tasks"
      filters={[
        { param: 'status', label: 'Status', options: meta?.task_statuses ?? [], all_label: 'All Statuses' },
        { param: 'kind', label: 'Type', options: meta?.task_kinds ?? [], all_label: 'All Types' },
      ]}
    />
  );
}

export function AlertsPage() {
  const { meta } = use_meta();
  const { user } = use_auth();
  const toast = use_toast();
  const [only_open, set_only_open] = useState('true');
  const [type, set_type] = useState('');
  const list = use_async((signal) => api.get<ListResponse<AlertItem>>('/alerts', { open: only_open, type }, signal), [only_open, type]);
  const can_write = user?.role !== 'viewer';

  const changed = () => {
    list.reload();
    window.dispatchEvent(new Event('alerts_changed'));
  };
  const ack = async (id: number) => {
    try {
      await api.post(`/alerts/${id}/ack`);
      changed();
    } catch (error) {
      toast.error(error_message(error));
    }
  };
  const ack_all = async () => {
    try {
      await api.post('/alerts/ack_all');
      toast.success('All Alerts Acknowledged');
      changed();
    } catch (error) {
      toast.error(error_message(error));
    }
  };

  return (
    <section className="stack">
      <div className="page_head">
        <h2>Alerts</h2>
        <Row justify="between" className="page_actions">
          {can_write ? (
            <Button icon="check" onClick={ack_all}>
              Acknowledge All
            </Button>
          ) : null}
        </Row>
      </div>
      <div className="toolbar">
        <PickButton compact label="Show" value={only_open} options={[{ value: 'true', label: 'Open Only' }, { value: 'false', label: 'All Alerts' }]} on_change={set_only_open} />
        <PickButton compact label="Type" value={type} options={[{ value: '', label: 'All Types' }, ...(meta?.alert_types ?? []).map((item) => ({ value: item, label: humanize(item) }))]} on_change={set_type} />
      </div>
      {list.loading && !list.data ? (
        <SkeletonRows />
      ) : list.error && !list.data ? (
        <ErrorState error={list.error} on_retry={list.reload} />
      ) : (list.data?.items.length ?? 0) === 0 ? (
        <EmptyState icon="bell" title="No Alerts" body="New cases, missed check ins, hotspots and clusters will appear here." />
      ) : (
        <ul className="alert_list">
          {list.data?.items.map((item) => (
            <li key={item.id} className={`alert_item${item.acknowledged_at ? ' alert_done' : ''}`}>
              <div className="alert_body">
                <Row justify="start" wrap>
                  <Tag value={item.type.includes('missed') || item.type.includes('hotspot') || item.type.includes('cluster') ? 'high' : item.type.includes('ending') ? 'ok' : 'medium'} label={humanize(item.type)} />
                  <span className="muted">{format_relative(item.created_at)}</span>
                </Row>
                <p>{item.body}</p>
                <Row justify="start" wrap>
                  {item.person_id ? <Link to={`/registry/people/${item.person_id}`}>{item.person_name ?? 'Person'}</Link> : null}
                  {item.place_id ? <Link to={`/registry/places/${item.place_id}`}>{item.place_name ?? 'Place'}</Link> : null}
                </Row>
              </div>
              {can_write && !item.acknowledged_at ? (
                <Button small icon="check" onClick={() => ack(item.id)}>
                  Acknowledge
                </Button>
              ) : item.acknowledged_at ? (
                <span className="muted">Done by {item.acknowledged_by_name ?? 'System'}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
