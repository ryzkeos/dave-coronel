import { useMemo, useState } from 'react';
import { Row, ResponsiveLabel } from '../components/ui/row';
import { Link, useSearchParams } from 'react-router-dom';
import { api, error_message } from '../api/client';
import type {
  AnalysisResponse,
  Hotspot,
  NetworkResponse,
  PathResponse,
  PersonCard,
  RankedPerson,
  RoadSegment,
  RouteResponse,
  SimulationResponse,
  SourceResponse,
  TraceHit,
  TraceResponse,
  TreeResponse,
} from '../api/types';
import { use_async } from '../api/use_async';
import { Tag } from '../components/data/badges';
import { TimeChart } from '../components/charts/charts';
import { DataTable, type Column } from '../components/data/data_table';
import { use_ref_options } from '../components/data/refs';
import { GraphLegend, NetworkGraph, type GraphEdge, type GraphNode } from '../components/graph/network_graph';
import { LeafletMap, type MapMarker } from '../components/map/leaflet_map';
import { Button } from '../components/ui/button';
import { SelectField, TextField } from '../components/ui/fields';
import { PickButton } from '../components/ui/pick_button';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { format_date, format_minutes, format_number, format_percent, humanize } from '../lib/format';
import { use_auth } from '../state/auth';
import { use_meta } from '../state/meta';
import { use_toast } from '../state/toast';

function PersonPicker({ label, value, on_change, cases_only }: { label: string; value: string; on_change: (value: string) => void; cases_only?: boolean }) {
  const options = use_ref_options(cases_only ? 'cases' : 'people');
  return (
    <SelectField label={label} value={value} onChange={(event) => on_change(event.target.value)}>
      <option value="">Choose a Person</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </SelectField>
  );
}

const risk_band = (risk: number) => (risk >= 0.25 ? 'high' : risk >= 0.08 ? 'medium' : 'low');
const RISK_OPTIONS = [
  { value: '0.03', label: 'Min Risk 3%' },
  { value: '0.08', label: 'Min Risk 8%' },
  { value: '0.25', label: 'Min Risk 25%' },
];

function graph_node(card: PersonCard, size: number, extra?: Partial<GraphNode>): GraphNode {
  return { id: card.id, label: card.full_name, status: card.status, size, ...extra };
}

export function TracePage() {
  const { disease_id } = use_meta();
  const { user } = use_auth();
  const toast = use_toast();
  const [params, set_params] = useSearchParams();
  const person = params.get('person') ?? '';
  const [depth, set_depth] = useState('2');
  const [min_risk, set_min_risk] = useState('0.03');
  const [chosen, set_chosen] = useState<Set<number> | null>(null);
  const [isolate, set_isolate] = useState(true);
  const [applying, set_applying] = useState(false);
  const [selected, set_selected] = useState<number | null>(null);
  const [result_note, set_result_note] = useState('');

  const case_people = use_async(() => api.get<{ items: { person_id: number; person_name: string; status: string }[] }>('/cases', { limit: 500, disease_id: disease_id ?? '' }), [disease_id], disease_id !== null);
  const trace = use_async(
    (signal) => api.get<TraceResponse>(`/graph/trace/${person}`, { depth, min_risk, disease_id: disease_id ?? '' }, signal),
    [person, depth, min_risk, disease_id],
    Boolean(person),
  );

  const eligible = (case_people.data?.items ?? []).filter((item) => item.status === 'confirmed' || item.status === 'probable');
  const hits = trace.data?.hits ?? [];
  const contact_hits = hits.filter((hit) => !hit.is_case);
  const effective = chosen ?? new Set(contact_hits.map((hit) => hit.person_id));

  const nodes = useMemo<GraphNode[]>(() => {
    if (!trace.data) return [];
    return [
      graph_node(trace.data.index, 1, { ring: true, fixed_label: true }),
      ...hits.filter((hit) => hit.person).map((hit) => graph_node(hit.person as PersonCard, Math.min(1, 0.2 + hit.risk * 2), { fixed_label: hit.depth === 1 && hit.band === 'high' })),
    ];
  }, [trace.data, hits]);
  const edges: GraphEdge[] = (trace.data?.edges ?? []).map((edge) => ({ a: edge.a, b: edge.b, risk: edge.risk }));

  const apply = async () => {
    set_applying(true);
    try {
      const response = await api.post<{ summary: { quarantines: number; tasks: number; alerts: number; skipped: number; isolation: boolean } }>(`/graph/trace/${person}/apply`, {
        depth: Number(depth),
        min_risk: Number(min_risk),
        person_ids: [...effective],
        isolate_index: isolate,
      });
      const s = response.summary;
      set_result_note(`Created ${s.quarantines} quarantine records, ${s.tasks} tasks and ${s.alerts} alerts${s.isolation ? ', and isolated the case' : ''}.`);
      toast.success('Trace Applied');
      window.dispatchEvent(new Event('alerts_changed'));
    } catch (error) {
      toast.error(error_message(error));
    } finally {
      set_applying(false);
    }
  };

  const toggle = (id: number) =>
    set_chosen((current) => {
      const next = new Set(current ?? contact_hits.map((hit) => hit.person_id));
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const columns: Column<TraceHit>[] = [
    {
      key: 'pick',
      header: 'Use',
      align: 'center',
      plain: true,
      render: (row) => (row.is_case ? <Tag value="confirmed" label="Case" /> : <input type="checkbox" aria-label={`Include ${row.person?.full_name ?? 'person'}`} checked={effective.has(row.person_id)} onChange={() => toggle(row.person_id)} />),
    },
    { key: 'name', header: 'Contact', align: 'left', plain: true, render: (row) => <Link to={`/registry/people/${row.person_id}`}>{row.person?.full_name ?? 'Unknown'}</Link> },
    { key: 'band', header: 'Risk', align: 'center', plain: true, render: (row) => <Tag value={row.band} label={`${humanize(row.band)} ${format_percent(row.risk)}`} /> },
    { key: 'depth', header: 'Degree', align: 'center', plain: true, render: (row) => (row.depth === 1 ? 'Direct' : `Level ${row.depth}`) },
    { key: 'via', header: 'Via', align: 'center', render: (row) => (row.depth > 1 ? row.parent?.full_name : null) },
    { key: 'time', header: 'Shared Time', align: 'center', plain: true, render: (row) => format_minutes(row.summary.total_minutes) },
    { key: 'where', header: 'Where', align: 'center', render: (row) => (row.places.length ? row.places.map((place) => place.name).join(', ') : row.summary.settings.map(humanize).join(', ')) },
    { key: 'rec', header: 'Advice', align: 'center', plain: true, render: (row) => <Tag value={row.recommendation} label={humanize(row.recommendation)} /> },
    { key: 'dates', header: 'Quarantine', align: 'center', plain: true, render: (row) => `${format_date(row.quarantine_from)} to ${format_date(row.quarantine_end)}` },
  ];

  const can_write = user?.role !== 'viewer';
  return (
    <section className="stack">
      <div className="page_head">
        <h2>Trace Contacts</h2>
      </div>
      <div className="toolbar toolbar_wide">
        <SelectField label="Case" value={person} onChange={(event) => { set_params(event.target.value ? { person: event.target.value } : {}); set_chosen(null); set_selected(null); set_result_note(''); }} field_class="toolbar_search">
          <option value="">Choose a Case</option>
          {eligible.map((item) => (
            <option key={item.person_id} value={item.person_id}>
              {item.person_name}
            </option>
          ))}
        </SelectField>
        <PickButton label="Depth" icon="route" value={depth} options={[1, 2, 3, 4].map((value) => ({ value: String(value), label: `${value} ${value === 1 ? 'Degree' : 'Degrees'}` }))} on_change={(value) => { set_depth(value); set_chosen(null); }} />
        <PickButton label="Minimum Risk" value={min_risk} options={RISK_OPTIONS} on_change={(value) => { set_min_risk(value); set_chosen(null); }} />
      </div>

      {!person ? (
        <EmptyState icon="graph" title="Pick a Case to Start" body="The trace follows reported contacts, shared places and households inside the infectious period." />
      ) : trace.loading && !trace.data ? (
        <SkeletonRows count={4} height="4rem" />
      ) : trace.error && !trace.data ? (
        <ErrorState error={trace.error} on_retry={trace.reload} title="Could Not Trace This Case" />
      ) : trace.data ? (
        <>
          <Row justify="around" wrap className="stat_grid">
            <div className="stat stat_error"><span className="stat_value">{trace.data.counts.high}</span><span className="stat_label">High Risk</span></div>
            <div className="stat stat_warning"><span className="stat_value">{trace.data.counts.medium}</span><span className="stat_label">Medium Risk</span></div>
            <div className="stat stat_success"><span className="stat_value">{trace.data.counts.low}</span><span className="stat_label">Low Risk</span></div>
            <div className="stat"><span className="stat_value">{trace.data.households.length}</span><span className="stat_label">Households Reached</span></div>
          </Row>
          <p className="muted">
            Infectious from {format_date(trace.data.window.from)} to {format_date(trace.data.window.to)} ({humanize(trace.data.window.basis)}).
          </p>
          <div className="card stack">
            <NetworkGraph label={`Contact tree for ${trace.data.index.full_name}`} nodes={nodes} edges={edges} selected={selected} on_select={set_selected} height="24rem" />
            <GraphLegend />
          </div>
          <DataTable rows={hits} columns={columns} row_key={(row) => row.person_id} min_width="64rem" empty_icon="shield" empty_title="No Contacts Found" empty_body="Try a lower minimum risk or more degrees." />
          {can_write && contact_hits.length > 0 ? (
            <div className="card stack">
              <h3>Apply This Trace</h3>
              <p className="muted">Creates quarantine for medium and high risk contacts, a follow up task for everyone selected, and alerts for high risk contacts. {effective.size} of {contact_hits.length} selected.</p>
              <label className="check_line">
                <input type="checkbox" checked={isolate} onChange={(event) => set_isolate(event.target.checked)} /> Isolate the case too
              </label>
              <Row justify="between">
                <Button onClick={() => set_chosen(new Set(contact_hits.filter((hit) => hit.band !== 'low').map((hit) => hit.person_id)))}>
                  <ResponsiveLabel long="Select Medium and High" short="Medium and High" />
                </Button>
                <Button variant="primary" icon="check" loading={applying} onClick={apply}>
                  Apply Trace
                </Button>
              </Row>
              {result_note ? <p className="state_inline" role="status">{result_note}</p> : null}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function RankTable({ title, rows, metric }: { title: string; rows: RankedPerson[]; metric: (row: RankedPerson) => string }) {
  return (
    <section className="card stack">
      <h3>{title}</h3>
      <ol className="plain_rows rank_list">
        {rows.slice(0, 6).map((row) => (
          <li key={row.person_id}>
            {row.person ? <Link to={`/registry/people/${row.person.id}`}>{row.person.full_name}</Link> : 'Unknown'}
            <span className="muted">{metric(row)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function NetworkPage() {
  const { meta, disease_id } = use_meta();
  const [min_risk, set_min_risk] = useState('0.3');
  const [status, set_status] = useState('');
  const [barangay, set_barangay] = useState('');
  const [cases_only, set_cases_only] = useState('');
  const [selected, set_selected] = useState<number | null>(null);
  const [from, set_from] = useState('');
  const [to, set_to] = useState('');
  const query = { min_risk, status, barangay, cases_only, disease_id: disease_id ?? '' };

  const network = use_async((signal) => api.get<NetworkResponse>('/graph/network', query, signal), [min_risk, status, barangay, cases_only, disease_id], disease_id !== null);
  const analysis = use_async((signal) => api.get<AnalysisResponse>('/graph/analysis', { min_risk: '0.1', disease_id: disease_id ?? '' }, signal), [disease_id], disease_id !== null);
  const path = use_async((signal) => api.get<PathResponse>('/graph/path', { from, to, disease_id: disease_id ?? '' }, signal), [from, to, disease_id], Boolean(from && to && from !== to));

  const nodes = useMemo<GraphNode[]>(() => {
    const items = network.data?.nodes ?? [];
    const max = Math.max(1, ...items.map((node) => node.strength));
    return items.map((node) => graph_node(node, node.strength / max, { ring: node.is_articulation && node.degree >= 3, fixed_label: node.status === 'confirmed' && node.degree >= 6 }));
  }, [network.data]);
  const edges: GraphEdge[] = (network.data?.edges ?? []).map((edge) => ({ a: edge.a, b: edge.b, risk: edge.risk }));
  const picked = network.data?.nodes.find((node) => node.id === selected) ?? null;
  const path_ids = path.data?.strongest?.hops.map((hop) => hop.person_id) ?? [];

  return (
    <section className="stack">
      <div className="page_head">
        <h2>Network Explorer</h2>
      </div>
      <div className="toolbar">
        <PickButton label="Minimum Risk" value={min_risk} options={[{ value: '0.1', label: 'Min Risk 10%' }, { value: '0.2', label: 'Min Risk 20%' }, { value: '0.3', label: 'Min Risk 30%' }, { value: '0.5', label: 'Min Risk 50%' }]} on_change={set_min_risk} />
        <PickButton label="Status" value={status} options={[{ value: '', label: 'All Statuses' }, ...(meta?.person_statuses ?? []).map((item) => ({ value: item, label: humanize(item) }))]} on_change={set_status} />
        <PickButton label="Barangay" value={barangay} options={[{ value: '', label: 'All Barangays' }, ...(meta?.barangays ?? []).map((item) => ({ value: item, label: item }))]} on_change={set_barangay} />
        <PickButton label="Who" value={cases_only} options={[{ value: '', label: 'Everyone' }, { value: 'true', label: 'Cases Only' }]} on_change={set_cases_only} />
      </div>

      <div className="graph_layout">
        <div className="card stack">
          {network.loading && !network.data ? (
            <SkeletonRows count={3} height="6rem" />
          ) : network.error && !network.data ? (
            <ErrorState error={network.error} on_retry={network.reload} />
          ) : nodes.length === 0 ? (
            <EmptyState icon="graph" title="No Links at This Level" body="Lower the minimum risk or clear the filters." />
          ) : (
            <>
              <NetworkGraph label="Contact network" nodes={nodes} edges={edges} selected={selected} path={path_ids} on_select={set_selected} height="34rem" />
              <GraphLegend />
              <p className="muted">
                Showing {nodes.length} of {network.data?.total_people} people and {edges.length} links. Larger shapes carry more risk. A ring marks a key connector.
              </p>
            </>
          )}
        </div>
        <aside className="card stack graph_side">
          <h3>{picked ? picked.full_name : 'Select a Person'}</h3>
          {picked ? (
            <>
              <Tag value={picked.status} />
              <dl className="facts">
                {[
                  ['Barangay', picked.barangay],
                  ['Direct Links', String(picked.degree)],
                  ['Total Risk Strength', format_number(picked.strength, 2)],
                  ['Bridge Score', format_number(picked.betweenness, 1)],
                  ['Key Connector', picked.is_articulation ? 'Yes' : 'No'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <Row justify="between">
                <Link className="btn btn_small" to={`/registry/people/${picked.id}`}>Profile</Link>
                <Button small onClick={() => set_from(String(picked.id))}>
                  <ResponsiveLabel long="Path From Here" short="From Here" />
                </Button>
                <Button small onClick={() => set_to(String(picked.id))}>
                  <ResponsiveLabel long="Path To Here" short="To Here" />
                </Button>
              </Row>
            </>
          ) : (
            <p className="muted">Click a shape to see its links and rank. Click empty space to clear.</p>
          )}
          <div className="divider_label">Path Finder</div>
          <PersonPicker label="From" value={from} on_change={set_from} />
          <PersonPicker label="To" value={to} on_change={set_to} />
          {path.loading ? <p className="muted">Searching...</p> : null}
          {path.data ? (
            path.data.strongest ? (
              <div className="stack">
                <p>
                  Strongest route: {path.data.strongest.hops.length - 1} steps, {format_percent(path.data.strongest.probability, 1)} chance of passing on.
                </p>
                <ol className="plain_list">
                  {path.data.strongest.hops.map((hop) => (
                    <li key={hop.person_id}>
                      {hop.person?.full_name ?? 'Unknown'}
                      {hop.risk_from_previous ? <span className="muted"> ({format_percent(hop.risk_from_previous)})</span> : null}
                    </li>
                  ))}
                </ol>
                {path.data.shortest ? <p className="muted">Fewest steps: {path.data.shortest.length - 1}.</p> : null}
              </div>
            ) : (
              <p className="muted">No connection found between these two people.</p>
            )
          ) : null}
        </aside>
      </div>

      {analysis.data ? (
        <>
          <Row justify="around" wrap className="stat_grid">
            <div className="stat"><span className="stat_value">{analysis.data.stats.links}</span><span className="stat_label">Strong Links</span></div>
            <div className="stat"><span className="stat_value">{format_number(analysis.data.stats.average_degree, 1)}</span><span className="stat_label">Average Links Each</span></div>
            <div className="stat"><span className="stat_value">{format_percent(analysis.data.stats.density, 1)}</span><span className="stat_label">Network Density</span></div>
            <div className="stat"><span className="stat_value">{analysis.data.clusters.length}</span><span className="stat_label">Case Clusters</span></div>
          </Row>
          <div className="grid_3">
            <RankTable title="Most Connected" rows={analysis.data.top_degree} metric={(row) => `${row.degree} links`} />
            <RankTable title="Strongest Exposure" rows={analysis.data.top_strength} metric={(row) => format_number(row.strength, 2)} />
            <RankTable title="Best Bridges" rows={analysis.data.top_betweenness} metric={(row) => format_number(row.betweenness, 1)} />
          </div>
          <section className="stack">
            <h3>Key Connectors</h3>
            <p className="muted">Removing these people would split the network. Prioritize them for testing and follow up.</p>
            <DataTable
              rows={analysis.data.articulation.slice(0, 10)}
              row_key={(row) => row.person_id}
              min_width="32rem"
              empty_icon="shield"
              empty_title="No Key Connectors"
              columns={[
                { key: 'person', header: 'Person', plain: true, render: (row) => (row.person ? <Link to={`/registry/people/${row.person.id}`}>{row.person.full_name}</Link> : 'Unknown') },
                { key: 'status', header: 'Status', align: 'center', plain: true, render: (row) => <Tag value={row.person?.status} /> },
                { key: 'degree', header: 'Links', align: 'center', plain: true },
                { key: 'betweenness', header: 'Bridge Score', align: 'center', plain: true, render: (row) => format_number(row.betweenness, 1) },
              ]}
            />
          </section>
          <section className="stack">
            <h3>Case Clusters</h3>
            <DataTable
              rows={analysis.data.clusters}
              row_key={(row) => row.id}
              min_width="44rem"
              empty_icon="users"
              empty_title="No Clusters"
              columns={[
                { key: 'id', header: 'Cluster', plain: true, render: (row) => `Cluster ${row.id}` },
                { key: 'cases', header: 'Cases', align: 'center', plain: true },
                { key: 'size', header: 'People', align: 'center', plain: true },
                { key: 'place', header: 'Main Place', align: 'center', render: (row) => row.top_place?.name },
                { key: 'barangays', header: 'Barangays', align: 'center', render: (row) => row.barangays.slice(0, 3).map((item) => item.name).join(', ') },
                { key: 'onset', header: 'Onset Range', align: 'center', plain: true, render: (row) => (row.first_onset ? `${format_date(row.first_onset)} to ${format_date(row.last_onset)}` : null) },
              ]}
            />
          </section>
        </>
      ) : null}
    </section>
  );
}

function RouteTool({ on_route }: { on_route: (path: [number, number][]) => void }) {
  const places = use_ref_options('places');
  const [from, set_from] = useState('');
  const [to, set_to] = useState('');
  const [mode, set_mode] = useState('walk');
  const [busy, set_busy] = useState(false);
  const [info, set_info] = useState('');
  const toast = use_toast();
  const go = async () => {
    set_busy(true);
    set_info('');
    try {
      const result = await api.get<RouteResponse>('/map/route', { from_place: from, to_place: to, mode });
      if (!result.found) {
        on_route([]);
        set_info('No road route was found between these places.');
      } else {
        on_route(result.path);
        set_info(`${format_number(result.distance_m / 1000, 2)} km, about ${format_minutes(result.minutes)} by ${mode === 'walk' ? 'walking' : 'driving'}.`);
      }
    } catch (error) {
      toast.error(error_message(error));
    } finally {
      set_busy(false);
    }
  };
  return (
    <div className="card stack">
      <h3>Road Route</h3>
      <div className="toolbar">
        <SelectField label="From" value={from} field_class="toolbar_search" onChange={(event) => set_from(event.target.value)}>
          <option value="">Choose a Place</option>
          {places.map((place) => (
            <option key={place.value} value={place.value}>
              {place.label}
            </option>
          ))}
        </SelectField>
        <SelectField label="To" value={to} field_class="toolbar_search" onChange={(event) => set_to(event.target.value)}>
          <option value="">Choose a Place</option>
          {places.map((place) => (
            <option key={place.value} value={place.value}>
              {place.label}
            </option>
          ))}
        </SelectField>
        <PickButton label="Travel By" icon="route" value={mode} options={[{ value: 'walk', label: 'Walking' }, { value: 'drive', label: 'Driving' }]} on_change={set_mode} />
        <Button variant="primary" loading={busy} disabled={!from || !to || from === to} onClick={go}>
          Show Route
        </Button>
      </div>
      {info ? <p role="status">{info}</p> : null}
    </div>
  );
}

export function HotspotsPage() {
  const { disease_id, meta } = use_meta();
  const [selected, set_selected] = useState<number | null>(null);
  const [road_level, set_road_level] = useState('off');
  const [route, set_route] = useState<[number, number][]>([]);
  const has_roads = Boolean(meta?.area?.has_roads);
  const roads = use_async((signal) => api.get<{ segments: RoadSegment[] }>('/map/roads', { level: road_level }, signal), [road_level, meta?.area?.id], has_roads && road_level !== 'off');
  const data = use_async((signal) => api.get<{ items: Hotspot[] }>('/graph/hotspots', { disease_id: disease_id ?? '' }, signal), [disease_id], disease_id !== null);
  const items = data.data?.items ?? [];
  const markers: MapMarker[] = items
    .filter((item) => item.place)
    .map((item) => ({
      id: item.place_id,
      lat: item.place!.lat,
      lng: item.place!.lng,
      label: item.place!.name,
      tone: item.place!.is_closed ? 'closed' : item.infectious_visitors >= 3 ? 'high' : item.infectious_visitors >= 2 ? 'medium' : 'low',
      radius: 7 + Math.min(14, item.infectious_visitors * 3),
      detail: `${item.infectious_visitors} infectious, ${item.exposed_people} exposed`,
    }));
  return (
    <section className="stack">
      <div className="page_head">
        <h2>Hotspots</h2>
      </div>
      {data.loading && !data.data ? (
        <SkeletonRows count={3} height="6rem" />
      ) : data.error && !data.data ? (
        <ErrorState error={data.error} on_retry={data.reload} />
      ) : items.length === 0 ? (
        <EmptyState icon="pin" title="No Hotspots" body="Places show here once infectious people have visited them." />
      ) : (
        <>
          {has_roads ? (
            <div className="toolbar">
              <PickButton label="Roads" icon="map" value={road_level} options={[{ value: 'off', label: 'Roads Hidden' }, { value: 'major', label: 'Main Roads' }, { value: 'all', label: 'All Roads' }]} on_change={set_road_level} />
              {roads.loading ? <span className="muted">Loading roads...</span> : null}
            </div>
          ) : (
            <p className="muted">No road data yet. An admin can import it from Admin, Map Data.</p>
          )}
          <LeafletMap label="Hotspot map" markers={markers} selected={selected} on_select={set_selected} height="26rem" roads={road_level === 'off' ? [] : (roads.data?.segments ?? [])} route={route} fit={route.length === 0} />
          <p className="muted">Marker size grows with infectious visitors. Red means three or more. Gray dashed means closed.</p>
          {has_roads ? <RouteTool on_route={set_route} /> : null}
          <DataTable
            rows={items}
            row_key={(row) => row.place_id}
            min_width="50rem"
            columns={[
              { key: 'place', header: 'Place', render: (row) => <Link to={`/registry/places/${row.place_id}`}>{row.place?.name ?? 'Place'}</Link>, plain: true },
              { key: 'type', header: 'Type', align: 'center', plain: true, render: (row) => humanize(row.place?.type) },
              { key: 'infectious_visitors', header: 'Infectious', align: 'center', plain: true },
              { key: 'exposed_people', header: 'Exposed', align: 'center', plain: true },
              { key: 'exposure_minutes', header: 'Shared Time', align: 'center', plain: true, render: (row) => format_minutes(row.exposure_minutes) },
              { key: 'risk_score', header: 'Risk Score', align: 'center', plain: true, render: (row) => format_number(row.risk_score, 2) },
              { key: 'closed', header: 'Status', align: 'center', plain: true, render: (row) => (row.place?.is_closed ? <Tag value="high" label="Closed" /> : <Tag value="ok" label="Open" />) },
            ]}
          />
        </>
      )}
    </section>
  );
}

export function SourcePage() {
  const { disease_id } = use_meta();
  const { user } = use_auth();
  const toast = use_toast();
  const [params, set_params] = useSearchParams();
  const person = params.get('person') ?? '';
  const cases = use_async(() => api.get<{ items: { person_id: number; person_name: string; status: string }[] }>('/cases', { limit: 500, disease_id: disease_id ?? '' }), [disease_id], disease_id !== null);
  const source = use_async((signal) => api.get<SourceResponse>(`/graph/source/${person}`, { disease_id: disease_id ?? '' }, signal), [person, disease_id], Boolean(person));
  const tree = use_async((signal) => api.get<TreeResponse>('/graph/tree', { disease_id: disease_id ?? '' }, signal), [disease_id], disease_id !== null);
  const [busy, set_busy] = useState<number | null>(null);

  const accept = async (id: number) => {
    set_busy(id);
    try {
      await api.post(`/graph/source/${person}/accept`, { infected_by_id: id });
      toast.success('Source Saved on the Case');
    } catch (error) {
      toast.error(error_message(error));
    } finally {
      set_busy(null);
    }
  };

  const tree_nodes = useMemo<GraphNode[]>(() => (tree.data?.nodes ?? []).filter((node) => node.person).map((node) => graph_node(node.person as PersonCard, Math.min(1, node.secondary / 6), { ring: tree.data?.superspreaders.includes(node.person_id) })), [tree.data]);
  const tree_edges: GraphEdge[] = (tree.data?.nodes ?? []).filter((node) => node.infected_by !== null).map((node) => ({ a: node.infected_by as number, b: node.person_id, risk: 0.3 }));

  return (
    <section className="stack_lg">
      <div className="stack">
        <div className="page_head">
          <h2>Likely Source</h2>
        </div>
        <div className="toolbar">
          <SelectField label="Case" value={person} field_class="toolbar_search" onChange={(event) => set_params(event.target.value ? { person: event.target.value } : {})}>
            <option value="">Choose a Case</option>
            {(cases.data?.items ?? []).filter((item) => item.status !== 'ruled_out').map((item) => (
              <option key={item.person_id} value={item.person_id}>
                {item.person_name}
              </option>
            ))}
          </SelectField>
        </div>
        {!person ? (
          <EmptyState icon="target" title="Pick a Case" body="We look back through the exposure window for infectious people the case met." />
        ) : source.loading && !source.data ? (
          <SkeletonRows count={3} />
        ) : source.error && !source.data ? (
          <ErrorState error={source.error} on_retry={source.reload} />
        ) : source.data ? (
          <>
            <p className="muted">
              Exposure window {format_date(source.data.exposure_from)} to {format_date(source.data.exposure_to)}.
              {source.data.community_acquired ? ' No strong source found, so this looks like community acquired.' : ''}
            </p>
            <DataTable
              rows={source.data.candidates}
              row_key={(row) => row.person_id}
              min_width="52rem"
              empty_icon="target"
              empty_title="No Candidate Sources"
              empty_body="No infectious person was linked to this case in the window."
              columns={[
                { key: 'person', header: 'Candidate', plain: true, render: (row) => (row.person ? <Link to={`/registry/people/${row.person.id}`}>{row.person.full_name}</Link> : 'Unknown') },
                { key: 'confidence', header: 'Confidence', align: 'center', plain: true, render: (row) => <Tag value={row.confidence >= 0.5 ? 'high' : row.confidence >= 0.2 ? 'medium' : 'low'} label={format_percent(row.confidence)} /> },
                { key: 'si', header: 'Serial Interval', align: 'center', plain: true, render: (row) => (row.serial_interval_days === null ? null : `${row.serial_interval_days} days`) },
                { key: 'where', header: 'Where', align: 'center', render: (row) => (row.places.length ? row.places.map((place) => place.name).join(', ') : row.settings.map(humanize).join(', ')) },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'actions',
                  plain: true,
                  render: (row) =>
                    user?.role === 'viewer' ? null : row.already_linked ? (
                      <Tag value="ok" label="Linked" />
                    ) : (
                      <Button small loading={busy === row.person_id} onClick={() => accept(row.person_id)}>
                        Set as Source
                      </Button>
                    ),
                },
              ]}
            />
            {source.data.exposure_places.length > 0 ? (
              <>
                <h3>Places With Infectious Visitors</h3>
                <DataTable
                  rows={source.data.exposure_places}
                  row_key={(row) => row.place_id}
                  min_width="30rem"
                  columns={[
                    { key: 'place', header: 'Place', plain: true, render: (row) => <Link to={`/registry/places/${row.place_id}`}>{row.place?.name ?? 'Place'}</Link> },
                    { key: 'infectious_visitors', header: 'Infectious Visitors', align: 'center', plain: true },
                    { key: 'minutes', header: 'Shared Time', align: 'center', plain: true, render: (row) => format_minutes(row.minutes) },
                  ]}
                />
              </>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="stack">
        <div className="page_head">
          <h2>Transmission Tree</h2>
        </div>
        {tree.loading && !tree.data ? (
          <SkeletonRows count={2} height="6rem" />
        ) : tree.data && tree_nodes.length > 0 ? (
          <>
            <Row justify="around" wrap className="stat_grid">
              <div className="stat"><span className="stat_value">{tree.data.roots.length}</span><span className="stat_label">Starting Cases</span></div>
              <div className="stat"><span className="stat_value">{format_number(tree.data.mean_secondary, 2)}</span><span className="stat_label">Average Secondary Cases</span></div>
              <div className="stat"><span className="stat_value">{tree.data.r_effective === null ? 'Not Set' : format_number(tree.data.r_effective, 2)}</span><span className="stat_label">Effective R</span></div>
              <div className="stat"><span className="stat_value">{tree.data.superspreaders.length}</span><span className="stat_label">Superspreaders</span></div>
            </Row>
            <div className="card stack">
              <NetworkGraph label="Transmission tree" nodes={tree_nodes} edges={tree_edges} height="26rem" />
              <p className="muted">Each line goes from the person who infected to the person infected. A ring marks a superspreader.</p>
            </div>
          </>
        ) : (
          <EmptyState icon="graph" title="No Linked Cases" body="Set the source of a case to build the tree." />
        )}
      </div>
    </section>
  );
}

const INTERVENTION_LABELS: Record<string, string> = {
  none: 'No Action',
  quarantine_traced: 'Quarantine Traced Contacts',
  close_hotspots: 'Close Hotspots',
  vaccinate_central: 'Vaccinate Key People',
  combined: 'All Combined',
};

export function SimulationPage() {
  const { disease_id } = use_meta();
  const toast = use_toast();
  const [intervention, set_intervention] = useState('quarantine_traced');
  const [days, set_days] = useState('60');
  const [scale, set_scale] = useState('0.5');
  const [compliance, set_compliance] = useState('0.6');
  const [delay, set_delay] = useState('3');
  const [coverage, set_coverage] = useState('0.5');
  const [hotspots, set_hotspots] = useState('3');
  const [runs, set_runs] = useState('20');
  const [seed, set_seed] = useState('42');
  const [running, set_running] = useState(false);
  const [result, set_result] = useState<SimulationResponse | null>(null);
  const [failed, set_failed] = useState<unknown>(null);

  const run = async () => {
    set_running(true);
    set_failed(null);
    try {
      const response = await api.post<SimulationResponse>('/graph/simulate', {
        days: Number(days),
        runs: Number(runs),
        seed: Number(seed),
        transmission_scale: Number(scale),
        intervention,
        compliance: Number(compliance),
        trace_delay_days: Number(delay),
        coverage: Number(coverage),
        hotspot_count: Number(hotspots),
        seed_person_ids: [],
        disease_id: disease_id ?? undefined,
      });
      set_result(response);
    } catch (error) {
      set_failed(error);
      toast.error(error_message(error));
    } finally {
      set_running(false);
    }
  };

  const labels = result ? result.scenario.curve.map((day) => String(day.day)) : [];
  const chart_lines = result
    ? [
        ...(result.baseline ? [{ name: 'No action', values: result.baseline.curve.map((day) => day.infectious), color: 'var(--line-1)', dashed: true }] : []),
        { name: INTERVENTION_LABELS[intervention] ?? 'Scenario', values: result.scenario.curve.map((day) => day.infectious), color: 'var(--line-3)', band: { low: result.scenario.curve.map((day) => day.infectious_low), high: result.scenario.curve.map((day) => day.infectious_high) } },
      ]
    : [];

  return (
    <section className="stack">
      <div className="page_head">
        <h2>Outbreak Simulation</h2>
      </div>
      <p className="muted">Runs many random spread simulations over the real contact network. It starts from the current active cases and compares your action to doing nothing.</p>
      <div className="card form_grid">
        <SelectField label="Action" value={intervention} onChange={(event) => set_intervention(event.target.value)}>
          {Object.entries(INTERVENTION_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField label="Days to Simulate" type="number" min={7} max={120} value={days} onChange={(event) => set_days(event.target.value)} />
        <TextField label="Spread Strength (0.1 to 5)" type="number" step="0.1" value={scale} onChange={(event) => set_scale(event.target.value)} hint="1 means the disease as recorded. Lower means more precautions in daily life." />
        <TextField label="Compliance (0 to 1)" type="number" step="0.05" value={compliance} onChange={(event) => set_compliance(event.target.value)} />
        <TextField label="Trace Delay (Days)" type="number" min={0} max={14} value={delay} onChange={(event) => set_delay(event.target.value)} />
        <TextField label="Vaccine Coverage (0 to 1)" type="number" step="0.05" value={coverage} onChange={(event) => set_coverage(event.target.value)} />
        <TextField label="Places to Close" type="number" min={0} max={10} value={hotspots} onChange={(event) => set_hotspots(event.target.value)} />
        <TextField label="Runs (1 to 100)" type="number" min={1} max={100} value={runs} onChange={(event) => set_runs(event.target.value)} />
        <TextField label="Random Seed" type="number" value={seed} onChange={(event) => set_seed(event.target.value)} hint="Same seed gives the same result." />
        <Row justify="between" className="form_full">
          <Button variant="primary" icon="play" loading={running} onClick={run}>
            Run Simulation
          </Button>
        </Row>
      </div>

      {failed && !result ? <ErrorState error={failed} on_retry={run} title="Simulation Failed" /> : null}
      {!result && !running && !failed ? <EmptyState icon="flask" title="No Run Yet" body="Choose an action and run the simulation to see the outcome." /> : null}
      {result ? (
        <>
          <Row justify="around" wrap className="stat_grid">
            <div className="stat stat_success"><span className="stat_value">{result.averted === null ? 'Not Set' : format_number(result.averted, 0)}</span><span className="stat_label">Infections Averted</span></div>
            <div className="stat"><span className="stat_value">{format_number(result.scenario.total_infected, 0)}</span><span className="stat_label">Total Infected</span></div>
            <div className="stat"><span className="stat_value">{format_percent(result.scenario.attack_rate)}</span><span className="stat_label">Attack Rate</span></div>
            <div className="stat"><span className="stat_value">Day {result.scenario.peak_day}</span><span className="stat_label">Peak ({format_number(result.scenario.peak_infectious, 0)} infectious)</span></div>
          </Row>
          <div className="card stack">
            <h3>Infectious People Over Time</h3>
            <TimeChart labels={labels} lines={chart_lines} label_format={(label) => `Day ${label}`} y_label="People" />
            <p className="muted">The shaded band is the range across runs. Seeds: {result.seeds.filter(Boolean).map((card) => card?.full_name).slice(0, 5).join(', ') || 'none'}.</p>
          </div>
        </>
      ) : null}
    </section>
  );
}

