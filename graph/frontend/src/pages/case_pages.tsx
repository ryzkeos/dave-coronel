import { useState } from 'react';
import { Link } from 'react-router-dom';
import { download_csv, error_message } from '../api/client';
import type { Case } from '../api/types';
import { Tag } from '../components/data/badges';
import { CrudPage, type FieldDef } from '../components/data/crud_page';
import type { Column } from '../components/data/data_table';
import { Button } from '../components/ui/button';
import { format_date, format_datetime, humanize } from '../lib/format';
import { use_meta } from '../state/meta';
import { use_toast } from '../state/toast';

interface LabTest {
  id: number;
  person_id: number;
  person_name: string;
  disease_name: string;
  test_type: string;
  taken_at: string;
  result: string;
  lab_name: string;
}

export function CasesPage() {
  const { meta, disease_id } = use_meta();
  const fields: FieldDef[] = [
    { name: 'person_id', label: 'Person', kind: 'ref', ref: 'people' },
    { name: 'disease_id', label: 'Disease', kind: 'ref', ref: 'diseases', initial: disease_id ?? undefined },
    { name: 'status', label: 'Case Status', kind: 'select', options: meta?.case_statuses ?? [] },
    { name: 'severity', label: 'Severity', kind: 'select', options: meta?.severities ?? [] },
    { name: 'detection', label: 'How It Was Found', kind: 'select', options: meta?.detections ?? [] },
    { name: 'onset_date', label: 'Symptom Onset', kind: 'date', nullable: true },
    { name: 'reported_date', label: 'Reported On', kind: 'date', initial: 'today' },
    { name: 'confirmed_date', label: 'Confirmed On', kind: 'date', nullable: true },
    { name: 'outcome_date', label: 'Outcome Date', kind: 'date', nullable: true },
    { name: 'symptoms', label: 'Symptoms', kind: 'text', full: true },
    { name: 'hospitalized', label: 'Hospitalized', kind: 'bool' },
    { name: 'hospital_id', label: 'Hospital', kind: 'ref', ref: 'hospitals', nullable: true },
    { name: 'infected_by_id', label: 'Infected By', kind: 'ref', ref: 'people', nullable: true },
    { name: 'source_note', label: 'Source Note', kind: 'text', full: true },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<Case>[] = [
    { key: 'person_name', header: 'Person' },
    { key: 'disease_name', header: 'Disease', align: 'center' },
    { key: 'status', header: 'Status', align: 'center', render: (row) => <Tag value={row.status} /> },
    { key: 'severity', header: 'Severity', align: 'center', render: (row) => <Tag value={row.severity} /> },
    { key: 'onset_date', header: 'Onset', align: 'center', plain: true, render: (row) => format_date(row.onset_date) },
    { key: 'reported_date', header: 'Reported', align: 'center', plain: true, render: (row) => format_date(row.reported_date) },
    { key: 'barangay', header: 'Barangay', align: 'center' },
    { key: 'infected_by_name', header: 'Source', align: 'center' },
  ];
  return (
    <CrudPage<Case>
      title="Cases"
      noun="Case"
      path="/cases"
      columns={columns}
      fields={fields}
      min_width="58rem"
      search_label="Search Cases"
      fixed_params={disease_id ? { disease_id } : undefined}
      link={(row) => `/registry/people/${row.person_id}`}
      row_actions={(row) =>
        row.status === 'confirmed' || row.status === 'probable' ? (
          <Link className="icon_btn" to={`/tracing/trace?person=${row.person_id}`} aria-label="Trace Contacts" title="Trace Contacts">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 7a2 2 0 100-4 2 2 0 000 4z M19 10a2 2 0 100-4 2 2 0 000 4z M10 21a2 2 0 100-4 2 2 0 000 4z M7.5 6.5l9 2 M7 7l3 10" />
            </svg>
          </Link>
        ) : null
      }
      filters={[
        { param: 'status', label: 'Status', options: meta?.case_statuses ?? [], all_label: 'All Statuses' },
        { param: 'severity', label: 'Severity', options: meta?.severities ?? [], all_label: 'All Severities' },
      ]}
    />
  );
}

export function TestsPage() {
  const { meta, disease_id } = use_meta();
  const fields: FieldDef[] = [
    { name: 'person_id', label: 'Person', kind: 'ref', ref: 'people' },
    { name: 'disease_id', label: 'Disease', kind: 'ref', ref: 'diseases', initial: disease_id ?? undefined },
    { name: 'test_type', label: 'Test Type', kind: 'select', options: meta?.test_types ?? [] },
    { name: 'taken_at', label: 'Taken At', kind: 'datetime', initial: 'now' },
    { name: 'result', label: 'Result', kind: 'select', options: meta?.test_results ?? [], hint: 'A positive result creates or confirms a case.' },
    { name: 'lab_name', label: 'Laboratory', kind: 'text' },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<LabTest>[] = [
    { key: 'person_name', header: 'Person', render: (row) => <Link to={`/registry/people/${row.person_id}`}>{row.person_name}</Link>, plain: true },
    { key: 'disease_name', header: 'Disease', align: 'center' },
    { key: 'test_type', header: 'Test', align: 'center', render: (row) => humanize(row.test_type), plain: true },
    { key: 'taken_at', header: 'Taken', align: 'center', render: (row) => format_datetime(row.taken_at), plain: true },
    { key: 'result', header: 'Result', align: 'center', render: (row) => <Tag value={row.result} /> },
    { key: 'lab_name', header: 'Laboratory', align: 'center' },
  ];
  return (
    <CrudPage<LabTest>
      title="Lab Tests"
      noun="Test"
      path="/tests"
      columns={columns}
      fields={fields}
      min_width="50rem"
      search_label="Search Tests"
      filters={[
        { param: 'result', label: 'Result', options: meta?.test_results ?? [], all_label: 'All Results' },
        { param: 'test_type', label: 'Test Type', options: meta?.test_types ?? [], all_label: 'All Types' },
      ]}
    />
  );
}

const REPORTS = [
  { file: 'line_list', title: 'Line List', body: 'One row per case with onset, status, severity, barangay and source.' },
  { file: 'contacts', title: 'Contacts', body: 'All reported contacts with duration, distance, masks and setting.' },
  { file: 'quarantine', title: 'Quarantine and Isolation', body: 'Every record with dates, location and latest check-in.' },
  { file: 'barangay_summary', title: 'Barangay Summary', body: 'Cases, active cases and attack rate for each barangay.' },
];

export function ReportsPage() {
  const toast = use_toast();
  const [busy, set_busy] = useState('');
  const get = async (file: string) => {
    set_busy(file);
    try {
      await download_csv(`/reports/${file}.csv`);
      toast.success('Report Downloaded');
    } catch (error) {
      toast.error(error_message(error));
    } finally {
      set_busy('');
    }
  };
  return (
    <section className="stack">
      <div className="page_head">
        <h2>Reports</h2>
      </div>
      <div className="card_grid">
        {REPORTS.map((report) => (
          <article key={report.file} className="card stack">
            <h3>{report.title}</h3>
            <p className="muted">{report.body}</p>
            <Button icon="download" block loading={busy === report.file} onClick={() => get(report.file)}>
              Download CSV
            </Button>
          </article>
        ))}
      </div>
    </section>
  );
}
