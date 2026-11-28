import { useState } from 'react';
import { Row } from '../components/ui/row';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Person, PersonCard, TimelineEntry } from '../api/types';
import { use_async } from '../api/use_async';
import { Tag } from '../components/data/badges';
import { DataTable, type Column } from '../components/data/data_table';
import { Marquee } from '../components/ui/marquee';

import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { format_date, format_datetime, format_minutes, format_number, format_percent, humanize } from '../lib/format';
import { use_meta } from '../state/meta';

type Row = Record<string, unknown> & { id: number };

interface Profile {
  person: Person;
  household: { id: number; name: string; address: string; barangay: string } | null;
  household_members: PersonCard[];
  cases: Row[];
  tests: Row[];
  quarantines: Row[];
  visits: Row[];
  contacts: Row[];
  centrality: { degree: number; strength: number; betweenness: number; closeness: number; is_articulation: boolean } | null;
  strongest_links: { person: PersonCard | null; risk: number; minutes: number; settings: string[]; events: number }[];
  likely_source: { person: PersonCard | null; confidence: number } | null;
}

interface Exposure {
  combined: number;
  sources: { source_id: number; risk: number; last_at: string | null; person: PersonCard | null }[];
}

const TABS = ['overview', 'timeline', 'contacts', 'visits', 'health', 'exposure'] as const;
type Tab = (typeof TABS)[number];

const text = (value: unknown) => (value === null || value === undefined || value === '' ? null : String(value));
const link_to = (id: unknown, name: unknown) => <Link to={`/registry/people/${String(id)}`}>{String(name ?? 'Person')}</Link>;

export function PersonPage() {
  const { id } = useParams();
  const { disease_id } = use_meta();
  const [tab, set_tab] = useState<Tab>('overview');
  const profile = use_async((signal) => api.get<Profile>(`/people/${id}/profile`, undefined, signal), [id]);
  const timeline = use_async((signal) => api.get<{ items: TimelineEntry[] }>(`/people/${id}/timeline`, undefined, signal), [id], tab === 'timeline');
  const exposure = use_async((signal) => api.get<Exposure>(`/graph/exposure/${id}`, { disease_id: disease_id ?? '' }, signal), [id, disease_id], tab === 'exposure');

  if (profile.error && !profile.data) return <div className="page"><ErrorState error={profile.error} on_retry={profile.reload} title="Could Not Load This Person" /></div>;
  if (!profile.data) return <div className="page"><SkeletonRows count={4} height="5rem" /></div>;
  const data = profile.data;
  const person = data.person;
  const has_case = data.cases.some((item) => item.status === 'confirmed' || item.status === 'probable');

  return (
    <div className="page stack_lg">
      <div className="page_head">
        <div className="head_title">
          <h1>{person.full_name}</h1>
          <Tag value={person.status} />
        </div>
        <Row justify="between" className="page_actions">
          <Link className="btn" to="/registry/people">Back to People</Link>
          {has_case ? (
            <Link className="btn btn_primary" to={`/tracing/trace?person=${person.id}`}>
              Trace Contacts
            </Link>
          ) : null}
        </Row>
      </div>

      <div className="segmented segmented_full tab_pick" role="tablist" aria-label="Profile Sections">
        {TABS.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => set_tab(name)}>
            {humanize(name)}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid_2">
          <section className="card stack">
            <h2>Details</h2>
            <dl className="facts">
              {[
                ['Age and Sex', `${person.age}, ${humanize(person.sex)}`],
                ['Birth Date', format_date(person.birth_date)],
                ['Contact Number', person.contact_number],
                ['Address', [person.address, person.barangay].filter(Boolean).join(', ')],
                ['Occupation', [person.occupation, person.workplace_name].filter(Boolean).join(', ')],
                ['Healthcare Worker', person.is_healthcare_worker ? 'Yes' : 'No'],
                ['Vaccine Doses', `${person.vaccine_doses}${person.last_vaccine_date ? `, last on ${format_date(person.last_vaccine_date)}` : ''}`],
                ['Comorbidities', person.comorbidities || 'None Recorded'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <Marquee>{value || 'Not Set'}</Marquee>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="card stack">
            <h2>Household</h2>
            {data.household ? (
              <>
                <p>
                  {data.household.name}, {data.household.address}
                </p>
                {data.household_members.length === 0 ? (
                  <p className="muted">No other members recorded.</p>
                ) : (
                  <ul className="plain_rows">
                    {data.household_members.map((member) => (
                      <li key={member.id}>
                        {link_to(member.id, member.full_name)}
                        <Tag value={member.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <EmptyState icon="home" title="No Household" body="This person is not linked to a household." />
            )}
          </section>
          <section className="card stack">
            <h2>Network Position</h2>
            {data.centrality ? (
              <Row justify="around" wrap className="stat_grid">
                <div className="stat"><span className="stat_value">{data.centrality.degree}</span><span className="stat_label">Direct Links</span></div>
                <div className="stat"><span className="stat_value">{format_number(data.centrality.betweenness, 1)}</span><span className="stat_label">Bridge Score</span></div>
                <div className="stat"><span className="stat_value">{data.centrality.is_articulation ? 'Yes' : 'No'}</span><span className="stat_label">Key Connector</span></div>
              </Row>
            ) : (
              <p className="muted">No strong links yet.</p>
            )}
            {data.likely_source?.person ? (
              <p>
                Likely source: {link_to(data.likely_source.person.id, data.likely_source.person.full_name)} ({format_percent(data.likely_source.confidence)} confidence)
              </p>
            ) : null}
          </section>
          <section className="card stack">
            <h2>Strongest Links</h2>
            {data.strongest_links.length === 0 ? (
              <EmptyState icon="link" title="No Links" />
            ) : (
              <ul className="plain_rows">
                {data.strongest_links.slice(0, 6).map((item) => (
                  <li key={item.person?.id}>
                    {item.person ? link_to(item.person.id, item.person.full_name) : 'Unknown'}
                    <span className="muted">
                      {format_percent(item.risk)} risk, {format_minutes(item.minutes)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'timeline' ? (
        <section className="card stack">
          {timeline.loading && !timeline.data ? (
            <SkeletonRows />
          ) : timeline.error ? (
            <ErrorState error={timeline.error} on_retry={timeline.reload} />
          ) : (timeline.data?.items.length ?? 0) === 0 ? (
            <EmptyState icon="history" title="Nothing Recorded" />
          ) : (
            <ol className="timeline">
              {timeline.data?.items.map((entry, index) => (
                <li key={`${entry.at}_${index}`} className={`timeline_${entry.kind}`}>
                  <span className="timeline_when">{format_datetime(entry.at)}</span>
                  <span className="timeline_title">{entry.title}</span>
                  <span className="muted">{entry.detail}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}

      {tab === 'contacts' ? (
        <DataTable
          rows={data.contacts}
          row_key={(row) => row.id}
          min_width="42rem"
          empty_icon="link"
          empty_title="No Reported Contacts"
          columns={[
            { key: 'other_name', header: 'Met With', render: (row) => link_to(row.other_id, row.other_name), plain: true },
            { key: 'contact_at', header: 'When', align: 'center', plain: true, render: (row) => format_datetime(text(row.contact_at)) },
            { key: 'duration_min', header: 'Duration', align: 'center', plain: true, render: (row) => format_minutes(Number(row.duration_min)) },
            { key: 'distance', header: 'Distance', align: 'center', plain: true, render: (row) => humanize(text(row.distance)) },
            { key: 'mask', header: 'Masks', align: 'center', plain: true, render: (row) => humanize(text(row.mask)) },
            { key: 'setting', header: 'Setting', align: 'center', plain: true, render: (row) => humanize(text(row.setting)) },
          ] as Column<Row>[]}
        />
      ) : null}

      {tab === 'visits' ? (
        <DataTable
          rows={data.visits}
          row_key={(row) => row.id}
          min_width="38rem"
          empty_icon="pin"
          empty_title="No Visits"
          columns={[
            { key: 'place_name', header: 'Place', render: (row) => <Link to={`/registry/places/${String(row.place_id)}`}>{String(row.place_name)}</Link>, plain: true },
            { key: 'place_type', header: 'Type', align: 'center', plain: true, render: (row) => humanize(text(row.place_type)) },
            { key: 'arrived_at', header: 'Arrived', align: 'center', plain: true, render: (row) => format_datetime(text(row.arrived_at)) },
            { key: 'stay', header: 'Stay', align: 'center', plain: true, render: (row) => format_minutes((Date.parse(String(row.departed_at)) - Date.parse(String(row.arrived_at))) / 60000) },
            { key: 'mask_worn', header: 'Mask', align: 'center', plain: true, render: (row) => (row.mask_worn ? 'Yes' : 'No') },
          ] as Column<Row>[]}
        />
      ) : null}

      {tab === 'health' ? (
        <div className="stack_lg">
          <section className="stack">
            <h2>Cases</h2>
            <DataTable
              rows={data.cases}
              row_key={(row) => row.id}
              min_width="40rem"
              empty_icon="clipboard"
              empty_title="No Case Records"
              columns={[
                { key: 'disease_name', header: 'Disease' },
                { key: 'status', header: 'Status', align: 'center', plain: true, render: (row) => <Tag value={text(row.status)} /> },
                { key: 'severity', header: 'Severity', align: 'center', plain: true, render: (row) => <Tag value={text(row.severity)} /> },
                { key: 'onset_date', header: 'Onset', align: 'center', plain: true, render: (row) => format_date(text(row.onset_date)) },
                { key: 'reported_date', header: 'Reported', align: 'center', plain: true, render: (row) => format_date(text(row.reported_date)) },
              ] as Column<Row>[]}
            />
          </section>
          <section className="stack">
            <h2>Tests</h2>
            <DataTable
              rows={data.tests}
              row_key={(row) => row.id}
              min_width="36rem"
              empty_icon="flask"
              empty_title="No Tests"
              columns={[
                { key: 'disease_name', header: 'Disease' },
                { key: 'test_type', header: 'Test', align: 'center', plain: true, render: (row) => humanize(text(row.test_type)) },
                { key: 'taken_at', header: 'Taken', align: 'center', plain: true, render: (row) => format_datetime(text(row.taken_at)) },
                { key: 'result', header: 'Result', align: 'center', plain: true, render: (row) => <Tag value={text(row.result)} /> },
              ] as Column<Row>[]}
            />
          </section>
          <section className="stack">
            <h2>Quarantine and Isolation</h2>
            <DataTable
              rows={data.quarantines}
              row_key={(row) => row.id}
              min_width="36rem"
              empty_icon="shield"
              empty_title="No Quarantine Records"
              columns={[
                { key: 'kind', header: 'Type', render: (row) => humanize(text(row.kind)), plain: true },
                { key: 'status', header: 'Status', align: 'center', plain: true, render: (row) => <Tag value={text(row.status)} /> },
                { key: 'period', header: 'Period', align: 'center', plain: true, render: (row) => `${format_date(text(row.start_date))} to ${format_date(text(row.end_date))}` },
                { key: 'reason', header: 'Reason', align: 'center' },
              ] as Column<Row>[]}
            />
          </section>
        </div>
      ) : null}

      {tab === 'exposure' ? (
        <section className="stack">
          {exposure.loading && !exposure.data ? (
            <SkeletonRows count={3} />
          ) : exposure.error ? (
            <ErrorState error={exposure.error} on_retry={exposure.reload} />
          ) : exposure.data ? (
            <>
              <Row justify="around" wrap className="stat_grid">
                <div className="stat"><span className="stat_value">{format_percent(exposure.data.combined)}</span><span className="stat_label">Combined Chance of Exposure</span></div>
                <div className="stat"><span className="stat_value">{exposure.data.sources.length}</span><span className="stat_label">Cases Met While Infectious</span></div>
              </Row>
              <DataTable
                rows={exposure.data.sources}
                row_key={(row) => row.source_id}
                min_width="32rem"
                empty_icon="shield"
                empty_title="No Known Exposure"
                empty_body="This person did not meet any case during its infectious period."
                columns={[
                  { key: 'person', header: 'Case', plain: true, render: (row) => (row.person ? link_to(row.person.id, row.person.full_name) : 'Unknown') },
                  { key: 'risk', header: 'Risk', align: 'center', plain: true, render: (row) => <Tag value={row.risk >= 0.25 ? 'high' : row.risk >= 0.08 ? 'medium' : 'low'} label={format_percent(row.risk)} /> },
                  { key: 'last_at', header: 'Last Contact', align: 'center', plain: true, render: (row) => (row.last_at ? format_datetime(row.last_at) : 'Household') },
                ]}
              />
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

