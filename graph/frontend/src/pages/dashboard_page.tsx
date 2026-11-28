import { Link } from 'react-router-dom';
import { Row } from '../components/ui/row';
import { api } from '../api/client';
import type { Dashboard } from '../api/types';
import { use_async } from '../api/use_async';
import { Tag } from '../components/data/badges';
import { BarList, TimeChart } from '../components/charts/charts';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { format_date, format_number, format_percent, format_relative, humanize } from '../lib/format';
import { use_meta } from '../state/meta';

function Stat({ value, label, tone }: { value: string | number; label: string; tone?: 'error' | 'warning' | 'success' }) {
  return (
    <div className={`stat${tone ? ` stat_${tone}` : ''}`}>
      <span className="stat_value">{value}</span>
      <span className="stat_label">{label}</span>
    </div>
  );
}

export function DashboardPage() {
  const { disease_id } = use_meta();
  const data = use_async((signal) => api.get<Dashboard>('/dashboard', { disease_id: disease_id ?? '' }, signal), [disease_id], disease_id !== null);

  if (data.error && !data.data) return <div className="page"><ErrorState error={data.error} on_retry={data.reload} /></div>;
  if (!data.data) {
    return (
      <div className="page">
        <SkeletonRows count={5} height="5rem" />
      </div>
    );
  }
  const { epi, totals, network, hotspots, status_counts } = data.data;
  const trend = epi.new_last_7d - epi.new_prev_7d;
  const r_tone = epi.r_estimate !== null && epi.r_estimate >= 1 ? 'error' : 'success';

  return (
    <div className="page stack_lg">
      <div className="page_head">
        <h1>{data.data.disease.name} Overview</h1>
      </div>

      <Row justify="around" wrap className="stat_grid">
        <Stat value={epi.total_cases} label="Total Cases" />
        <Stat value={epi.active_cases} label="Active Cases" tone={epi.active_cases > 0 ? 'warning' : 'success'} />
        <Stat value={`${epi.new_last_7d}`} label={`New This Week (${trend >= 0 ? '+' : ''}${trend})`} tone={trend > 0 ? 'error' : 'success'} />
        <Stat value={epi.r_estimate === null ? 'Not Set' : format_number(epi.r_estimate, 2)} label="Reproduction Number" tone={r_tone} />
        <Stat value={totals.active_quarantine ?? 0} label="In Quarantine" />
        <Stat value={format_percent(totals.positivity as number | null)} label="Test Positivity (7 Days)" />
      </Row>

      <div className="grid_2">
        <section className="card stack">
          <h2>Cases by Day</h2>
          <TimeChart labels={epi.curve.map((day) => day.date)} bars={{ name: 'New cases', values: epi.curve.map((day) => day.new_cases), color: 'var(--line-1)' }} lines={[{ name: '7 day average', values: epi.curve.map((day) => day.average_7d), color: 'var(--line-5)' }, { name: 'Active', values: epi.curve.map((day) => day.active), color: 'var(--line-6)', dashed: true }]} />
          <p className="muted">
            Doubling time {epi.doubling_days === null ? 'is not available' : `is ${format_number(epi.doubling_days, 1)} days`}. Fatality {format_percent(epi.case_fatality, 1)}. Hospitalized {epi.hospitalized}.
          </p>
        </section>

        <section className="card stack">
          <h2>Contact Network</h2>
          <Row justify="around" wrap className="stat_grid">
            <Stat value={network.clusters} label="Clusters" />
            <Stat value={network.superspreaders} label="Superspreaders" tone={network.superspreaders > 0 ? 'error' : undefined} />
            <Stat value={network.key_connectors} label="Key Connectors" />
          </Row>
          <p className="muted">Key connectors link groups of people. Isolating them early cuts the most paths.</p>
          <Link to="/tracing/network">Open Network Explorer</Link>
        </section>
      </div>

      <div className="grid_2">
        <section className="card stack">
          <h2>Cases by Barangay</h2>
          <BarList items={epi.by_barangay.filter((row) => row.cases > 0).slice(0, 8).map((row) => ({ label: row.barangay, value: row.cases }))} color="var(--line-2)" />
          {epi.by_barangay.every((row) => row.cases === 0) ? <EmptyState icon="map" title="No Cases Yet" /> : null}
        </section>
        <section className="card stack">
          <h2>Cases by Age Group</h2>
          <BarList items={epi.by_age.map((row) => ({ label: row.group, value: row.cases }))} color="var(--line-4)" />
        </section>
      </div>

      <div className="grid_2">
        <section className="card stack">
          <h2>Top Hotspots</h2>
          {hotspots.length === 0 ? (
            <EmptyState icon="pin" title="No Hotspots" body="Places with infectious visitors show here." />
          ) : (
            <ul className="plain_rows">
              {hotspots.map((spot) => (
                <li key={spot.place_id}>
                  <Link to={`/registry/places/${spot.place_id}`}>{spot.place?.name ?? 'Place'}</Link>
                  <span className="muted">
                    {spot.infectious_visitors} infectious, {spot.exposed_people} exposed
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card stack">
          <h2>People by Status</h2>
          <BarList items={status_counts.map((row) => ({ label: humanize(row.status), value: row.count }))} />
        </section>
      </div>

      <div className="grid_3">
        <section className="card stack">
          <h2>Quarantine Ending Soon</h2>
          {data.data.quarantine_ending.length === 0 ? (
            <EmptyState icon="check" title="None Ending" />
          ) : (
            <ul className="plain_rows">
              {data.data.quarantine_ending.map((item) => (
                <li key={item.id}>
                  <Link to={`/registry/people/${item.person_id}`}>{item.person_name}</Link>
                  <span className="muted">{format_date(item.end_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card stack">
          <h2>Open Tasks</h2>
          {data.data.tasks.length === 0 ? (
            <EmptyState icon="clipboard" title="No Open Tasks" />
          ) : (
            <ul className="plain_rows">
              {data.data.tasks.map((item) => (
                <li key={item.id}>
                  <Link to={`/registry/people/${item.person_id}`}>{item.person_name}</Link>
                  <span className="muted">{format_date(item.due_date)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/followup/tasks">All Tasks</Link>
        </section>
        <section className="card stack">
          <h2>Latest Alerts</h2>
          {data.data.alerts.length === 0 ? (
            <EmptyState icon="bell" title="No Open Alerts" />
          ) : (
            <ul className="plain_rows">
              {data.data.alerts.map((item) => (
                <li key={item.id}>
                  <span className="alert_line">
                    <Tag value="medium" label={humanize(item.type)} />
                    <span className="muted">{format_relative(item.created_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/followup/alerts">All Alerts</Link>
        </section>
      </div>
    </div>
  );
}
