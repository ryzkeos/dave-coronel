import { Link, useParams } from 'react-router-dom';
import { Row } from '../components/ui/row';
import { api } from '../api/client';
import type { Place } from '../api/types';
import { use_async } from '../api/use_async';
import { Tag } from '../components/data/badges';
import { DataTable } from '../components/data/data_table';
import { LeafletMap } from '../components/map/leaflet_map';
import { Marquee } from '../components/ui/marquee';
import { ErrorState, SkeletonRows } from '../components/ui/states';
import { format_datetime, format_minutes, humanize } from '../lib/format';

interface Visitor {
  id: number;
  person_id: number;
  person_name: string;
  status: string;
  arrived_at: string;
  departed_at: string;
  mask_worn: number;
}

interface Insight {
  place: Place;
  unique_visitors: number;
  visitors: Visitor[];
  hotspot: { infectious_visitors: number; exposed_people: number; exposure_minutes: number; risk_score: number } | null;
  recommendation: string;
}

export function PlacePage() {
  const { id } = useParams();
  const data = use_async((signal) => api.get<Insight>(`/places/${id}/insight`, undefined, signal), [id]);
  if (data.error && !data.data) return <div className="page"><ErrorState error={data.error} on_retry={data.reload} title="Could Not Load This Place" /></div>;
  if (!data.data) return <div className="page"><SkeletonRows count={4} height="5rem" /></div>;
  const { place, hotspot } = data.data;
  return (
    <div className="page stack_lg">
      <div className="page_head">
        <div className="head_title">
          <h1>{place.name}</h1>
          {place.is_closed ? <Tag value="high" label="Closed" /> : null}
        </div>
        <Row justify="between" className="page_actions">
          <Link className="btn" to="/registry/places">Back to Places</Link>
        </Row>
      </div>
      <div className="grid_2">
        <section className="card stack">
          <h2>Details</h2>
          <dl className="facts">
            {[
              ['Type', humanize(place.type)],
              ['Address', [place.address, place.barangay].filter(Boolean).join(', ')],
              ['Ventilation', humanize(place.ventilation)],
              ['Setting', place.is_indoor ? 'Indoor' : 'Outdoor'],
              ['Capacity', place.capacity ? String(place.capacity) : 'Not Set'],
              ['Unique Visitors', String(data.data.unique_visitors)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <Marquee>{value || 'Not Set'}</Marquee>
                </dd>
              </div>
            ))}
          </dl>
          <p>{data.data.recommendation}</p>
          {hotspot ? (
            <p className="muted">
              {hotspot.infectious_visitors} infectious visitors, {hotspot.exposed_people} exposed people, {format_minutes(hotspot.exposure_minutes)} of shared time.
            </p>
          ) : null}
        </section>
        <LeafletMap label={`Map of ${place.name}`} height="18rem" markers={[{ id: place.id, lat: place.lat, lng: place.lng, label: place.name, tone: place.is_closed ? 'closed' : hotspot ? 'high' : 'neutral', radius: 12 }]} />
      </div>
      <section className="stack">
        <h2>Recent Visitors</h2>
        <DataTable
          rows={data.data.visitors}
          row_key={(row) => row.id}
          min_width="40rem"
          empty_icon="users"
          empty_title="No Visits Recorded"
          columns={[
            { key: 'person_name', header: 'Person', render: (row) => <Link to={`/registry/people/${row.person_id}`}>{row.person_name}</Link>, plain: true },
            { key: 'status', header: 'Status', align: 'center', plain: true, render: (row) => <Tag value={row.status} /> },
            { key: 'arrived_at', header: 'Arrived', align: 'center', plain: true, render: (row) => format_datetime(row.arrived_at) },
            { key: 'stay', header: 'Stay', align: 'center', plain: true, render: (row) => format_minutes((Date.parse(row.departed_at) - Date.parse(row.arrived_at)) / 60000) },
            { key: 'mask_worn', header: 'Mask', align: 'center', plain: true, render: (row) => (row.mask_worn ? 'Yes' : 'No') },
          ]}
        />
      </section>
    </div>
  );
}
