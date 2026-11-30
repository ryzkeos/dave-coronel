import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, error_message } from '../api/client';
import type { Hotspot, ListResponse, Place, RoadSegment, RouteOption, RouteResponse, SuspectsResponse } from '../api/types';
import { use_async } from '../api/use_async';
import { Tag } from '../components/data/badges';
import { DataTable } from '../components/data/data_table';
import { LeafletMap, type MapLink, type MapMarker, type MapMe, type MapPin, type MapRoute } from '../components/map/leaflet_map';
import { Button } from '../components/ui/button';
import { SelectField } from '../components/ui/fields';
import { PickButton } from '../components/ui/pick_button';
import { Row } from '../components/ui/row';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/states';
import { format_minutes, format_number, format_percent, humanize } from '../lib/format';
import { use_meta } from '../state/meta';
import { use_toast } from '../state/toast';

const PERSON_BASE = 1_000_000;

interface Point {
  key: string;
  label: string;
  lat: number;
  lng: number;
}

const tone_of = (band: string): MapMarker['tone'] => (band === 'high' ? 'high' : band === 'medium' ? 'medium' : 'low');

function Toggle({ on, label, on_click }: { on: boolean; label: string; on_click: () => void }) {
  return (
    <Button variant={on ? 'primary' : 'default'} aria-pressed={on} onClick={on_click}>
      {label}
    </Button>
  );
}

export function MapPage() {
  const { disease_id, meta } = use_meta();
  const toast = use_toast();
  const [params, set_params] = useSearchParams();
  const focus = params.get('case') ?? '';
  const person_focus = params.get('person') ?? '';
  const [show_places, set_show_places] = useState(true);
  const [show_hotspots, set_show_hotspots] = useState(true);
  const [show_suspects, set_show_suspects] = useState(true);
  const [road_level, set_road_level] = useState('off');
  const [selected, set_selected] = useState<number | null>(null);
  const [from, set_from] = useState<Point | null>(null);
  const [to, set_to] = useState<Point | null>(null);
  const [mode, set_mode] = useState('walk');
  const [options, set_options] = useState<RouteOption[]>([]);
  const [chosen, set_chosen] = useState(1);
  const [busy, set_busy] = useState(false);
  const [me, set_me] = useState<MapMe | null>(null);
  const [watch_id, set_watch_id] = useState<number | null>(null);

  const has_roads = Boolean(meta?.area?.has_roads);
  const ready = disease_id !== null;
  const places = use_async((signal) => api.get<ListResponse<Place>>('/places', { limit: 500 }, signal), [meta?.area?.id], true);
  const hotspots = use_async((signal) => api.get<{ items: Hotspot[] }>('/graph/hotspots', { disease_id: disease_id ?? '' }, signal), [disease_id], ready);
  const suspects = use_async((signal) => api.get<SuspectsResponse>('/graph/suspects', { disease_id: disease_id ?? '', case_person_id: focus, focus_person_id: person_focus }, signal), [disease_id, focus, person_focus], ready);
  const roads = use_async((signal) => api.get<{ segments: RoadSegment[] }>('/map/roads', { level: road_level }, signal), [road_level, meta?.area?.id], has_roads && road_level !== 'off');

  const spot_by_place = useMemo(() => new Map((hotspots.data?.items ?? []).map((item) => [item.place_id, item])), [hotspots.data]);
  const case_by_id = useMemo(() => new Map((suspects.data?.cases ?? []).map((item) => [item.id, item])), [suspects.data]);
  const placed = (suspects.data?.suspects ?? []).filter((item) => item.lat !== null && item.lng !== null);

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    for (const place of places.data?.items ?? []) {
      const spot = spot_by_place.get(place.id);
      if (spot && show_hotspots) {
        list.push({
          id: place.id,
          lat: place.lat,
          lng: place.lng,
          label: place.name,
          tone: place.is_closed ? 'closed' : spot.infectious_visitors >= 3 ? 'high' : spot.infectious_visitors >= 2 ? 'medium' : 'low',
          radius: 7 + Math.min(14, spot.infectious_visitors * 3),
          detail: `${spot.infectious_visitors} infectious, ${spot.exposed_people} exposed`,
          kind: 'place',
        });
      } else if (show_places) {
        list.push({ id: place.id, lat: place.lat, lng: place.lng, label: place.name, tone: place.is_closed ? 'closed' : 'neutral', radius: 5, kind: 'place' });
      }
    }
    if (show_suspects) {
      for (const item of suspects.data?.cases ?? []) {
        if (item.lat !== null && item.lng !== null) list.push({ id: PERSON_BASE + item.id, lat: item.lat, lng: item.lng, label: item.full_name, tone: 'high', detail: 'Case', kind: 'case' });
      }
      for (const item of placed) {
        list.push({
          id: PERSON_BASE + item.person_id,
          lat: item.lat as number,
          lng: item.lng as number,
          label: item.person?.full_name ?? 'Person',
          tone: tone_of(item.band),
          detail: `${item.kind === 'source' ? 'Possible source' : 'Contact'}, ${format_percent(item.risk)}`,
          kind: 'suspect',
        });
      }
    }
    const target = suspects.data?.focus;
    if (target && target.lat !== null && target.lng !== null && !list.some((item) => item.id === PERSON_BASE + target.id)) {
      list.push({ id: PERSON_BASE + target.id, lat: target.lat, lng: target.lng, label: target.full_name, tone: 'neutral', detail: 'Person', kind: 'suspect' });
    }
    return list;
  }, [places.data, spot_by_place, show_places, show_hotspots, show_suspects, suspects.data]);

  const links = useMemo<MapLink[]>(() => {
    if (!show_suspects) return [];
    const result: MapLink[] = [];
    for (const item of placed) {
      if (!focus && item.band !== 'high' && item.person_id + PERSON_BASE !== selected) continue;
      const target = case_by_id.get(item.case_person_id);
      if (!target || target.lat === null || target.lng === null) continue;
      result.push({ from: [item.lat as number, item.lng as number], to: [target.lat, target.lng], tone: tone_of(item.band) });
    }
    return result;
  }, [placed, case_by_id, show_suspects, focus, selected]);

  const points = useMemo<Point[]>(() => {
    const list: Point[] = me ? [{ key: 'me', label: 'My Location', lat: me.lat, lng: me.lng }] : [];
    for (const place of places.data?.items ?? []) list.push({ key: `place_${place.id}`, label: place.name, lat: place.lat, lng: place.lng });
    for (const item of suspects.data?.cases ?? []) if (item.lat !== null && item.lng !== null) list.push({ key: `person_${item.id}`, label: `${item.full_name} (Case)`, lat: item.lat, lng: item.lng });
    for (const item of placed) list.push({ key: `person_${item.person_id}`, label: `${item.person?.full_name ?? 'Person'} (Suspect)`, lat: item.lat as number, lng: item.lng as number });
    const seen = new Set<string>();
    return list.filter((item) => (seen.has(item.key) ? false : (seen.add(item.key), true)));
  }, [places.data, suspects.data, placed, me]);

  const point_for_marker = (id: number): Point | null => {
    const marker = markers.find((item) => item.id === id);
    return marker ? { key: `marker_${id}`, label: marker.label, lat: marker.lat, lng: marker.lng } : null;
  };

  const pick_point = (point: Point) => {
    set_options([]);
    if (!from || (from && to)) {
      set_from(point);
      set_to(null);
    } else set_to(point);
  };

  const on_select = (id: number) => {
    set_selected(id);
    const point = point_for_marker(id);
    if (point && has_roads) pick_point(point);
  };

  const on_tap = (lat: number, lng: number) => {
    if (!has_roads) return;
    set_selected(null);
    pick_point({ key: `tap_${lat}_${lng}`, label: `Map point ${format_number(lat, 4)}, ${format_number(lng, 4)}`, lat, lng });
  };

  const choose = (setter: (value: Point | null) => void, key: string) => {
    set_options([]);
    setter(points.find((item) => item.key === key) ?? null);
  };

  const stop_location = () => {
    if (watch_id !== null) navigator.geolocation.clearWatch(watch_id);
    set_watch_id(null);
    set_me(null);
  };

  const toggle_location = () => {
    if (watch_id !== null) {
      stop_location();
      return;
    }
    if (!('geolocation' in navigator)) {
      toast.error('This device cannot share its location');
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (position) => set_me({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy }),
      (error) => {
        toast.error(error.code === error.PERMISSION_DENIED ? 'Location is blocked. Allow it in the browser to use this.' : 'Could not get your location');
        stop_location();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    set_watch_id(id);
  };

  useEffect(
    () => () => {
      if (watch_id !== null) navigator.geolocation.clearWatch(watch_id);
    },
    [watch_id],
  );

  useEffect(() => {
    const target = suspects.data?.focus;
    if (target && target.lat !== null && target.lng !== null) set_selected(PERSON_BASE + target.id);
  }, [suspects.data?.focus]);

  const find = async () => {
    if (!from || !to) return;
    set_busy(true);
    try {
      const result = await api.get<RouteResponse>('/map/route', { from_lat: from.lat, from_lng: from.lng, to_lat: to.lat, to_lng: to.lng, mode, count: 3, disease_id: disease_id ?? '' });
      set_options(result.routes);
      set_chosen(result.routes[0]?.id ?? 1);
      if (!result.found) toast.error('No road route found between these points');
    } catch (error) {
      toast.error(error_message(error));
    } finally {
      set_busy(false);
    }
  };

  const reset = () => {
    set_from(null);
    set_to(null);
    set_options([]);
  };

  const routes: MapRoute[] = options.map((item) => ({ id: item.id, path: item.path, selected: item.id === chosen }));
  const pins: MapPin[] = [from, to].filter((item): item is Point => item !== null).map((item) => ({ lat: item.lat, lng: item.lng, label: item.label }));
  const selected_person = selected !== null && selected >= PERSON_BASE ? selected - PERSON_BASE : null;
  const selected_suspect = placed.find((item) => item.person_id === selected_person) ?? null;
  const selected_case = selected_person !== null ? case_by_id.get(selected_person) ?? null : null;
  const selected_focus = selected_person !== null && !selected_suspect && !selected_case && suspects.data?.focus?.id === selected_person ? suspects.data.focus : null;
  const selected_place = selected !== null && selected < PERSON_BASE ? (places.data?.items ?? []).find((item) => item.id === selected) ?? null : null;
  const loading = (places.loading && !places.data) || (hotspots.loading && !hotspots.data);

  const case_options = [{ value: '', label: 'All Cases' }, ...(suspects.data && focus === '' ? suspects.data.cases : suspects.data?.cases ?? []).map((item) => ({ value: String(item.id), label: item.full_name }))];

  return (
    <section className="stack">
      <div className="page_head">
        <h2>Map</h2>
      </div>
      <div className="map_controls">
        <Row justify="between" className="map_toggles">
          <Toggle on={show_hotspots} label="Hotspots" on_click={() => set_show_hotspots(!show_hotspots)} />
          <Toggle on={show_suspects} label="Suspects" on_click={() => set_show_suspects(!show_suspects)} />
          <Toggle on={show_places} label="Places" on_click={() => set_show_places(!show_places)} />
        </Row>
        <Row justify="between" className="map_filters">
          {has_roads ? (
            <PickButton compact label="Roads" icon="map" value={road_level} options={[{ value: 'off', label: 'Roads Off' }, { value: 'major', label: 'Main Roads' }, { value: 'all', label: 'All Roads' }]} on_change={set_road_level} />
          ) : null}
          <Button icon="target" aria-pressed={watch_id !== null} variant={watch_id !== null ? 'primary' : 'default'} title="Show my live location" onClick={toggle_location}>
            <span className="compact_text">My Location</span>
          </Button>
          <PickButton
            compact
            label="Case"
            icon="users"
            value={focus}
            options={case_options}
            on_change={(value) => {
              set_params(value ? { case: value } : {}, { replace: true });
              set_selected(null);
            }}
          />
        </Row>
      </div>

      {loading ? (
        <SkeletonRows count={3} height="6rem" />
      ) : places.error && !places.data ? (
        <ErrorState error={places.error} on_retry={places.reload} />
      ) : (
        <div className="graph_layout">
          <div className="stack">
            <LeafletMap label="Contact tracing map" markers={markers} selected={selected} on_select={on_select} height="30rem" roads={road_level === 'off' ? [] : (roads.data?.segments ?? [])} routes={routes} on_route_select={set_chosen} links={links} pins={pins} me={me} on_map_click={on_tap} fit={routes.length === 0} />
            <Row justify="center" wrap className="map_key">
              <span className="key_item"><i className="key_dot key_high" />High</span>
              <span className="key_item"><i className="key_dot key_medium" />Medium</span>
              <span className="key_item"><i className="key_dot key_low" />Low</span>
              <span className="key_item"><i className="key_dot key_case" />Case</span>
              <span className="key_item"><i className="key_dot key_ring" />Suspect</span>
            </Row>
          </div>
          <aside className="card stack graph_side">
            <h3>{selected_suspect ? (selected_suspect.person?.full_name ?? 'Suspect') : selected_case ? selected_case.full_name : selected_focus ? selected_focus.full_name : selected_place ? selected_place.name : 'Details'}</h3>
            {selected_suspect ? (
              <>
                <Row justify="between">
                  <Tag value={selected_suspect.band} label={`${humanize(selected_suspect.band)} ${format_percent(selected_suspect.risk)}`} />
                  <Tag value={selected_suspect.kind === 'source' ? 'info' : 'warning'} label={selected_suspect.kind === 'source' ? 'Possible Source' : 'Contact'} />
                </Row>
                <p>
                  Linked to <Link to={`/registry/people/${selected_suspect.case_person_id}`}>{case_by_id.get(selected_suspect.case_person_id)?.full_name ?? 'a case'}</Link>
                  {selected_suspect.places.length ? `, met at ${selected_suspect.places[0].name}` : ''}.
                </p>
                {selected_suspect.road_m !== null ? <p className="muted">{format_number(selected_suspect.road_m / 1000, 2)} km by road, {format_minutes(selected_suspect.walk_minutes ?? 0)} walking.</p> : null}
                <Row justify="between">
                  <Link className="btn" to={`/registry/people/${selected_suspect.person_id}`}>Profile</Link>
                  <Link className="btn" to={`/tracing/source?person=${selected_suspect.case_person_id}`}>Trace</Link>
                </Row>
              </>
            ) : selected_case ? (
              <Row justify="between">
                <Link className="btn" to={`/registry/people/${selected_case.id}`}>Profile</Link>
                <Button onClick={() => set_params({ case: String(selected_case.id) }, { replace: true })}>Only This Case</Button>
              </Row>
            ) : selected_focus ? (
              <Link className="btn" to={`/registry/people/${selected_focus.id}`}>Profile</Link>
            ) : selected_place ? (
              <>
                <p className="muted">{humanize(selected_place.type)}, {selected_place.barangay}</p>
                <Link className="btn" to={`/registry/places/${selected_place.id}`}>Open Place</Link>
              </>
            ) : (
              <p className="muted">Tap a marker or the map.</p>
            )}

            <div className="divider_label">Route</div>
            {has_roads ? (
              <>
                <SelectField label="From" value={from?.key.startsWith('tap_') || from?.key.startsWith('marker_') ? '' : (from?.key ?? '')} onChange={(event) => choose(set_from, event.target.value)}>
                  <option value="">{from ? from.label : 'Choose or Tap the Map'}</option>
                  {points.map((item) => (
                    <option key={item.key} value={item.key}>{item.label}</option>
                  ))}
                </SelectField>
                <SelectField label="To" value={to?.key.startsWith('tap_') || to?.key.startsWith('marker_') ? '' : (to?.key ?? '')} onChange={(event) => choose(set_to, event.target.value)}>
                  <option value="">{to ? to.label : 'Choose or Tap the Map'}</option>
                  {points.map((item) => (
                    <option key={item.key} value={item.key}>{item.label}</option>
                  ))}
                </SelectField>
                <Row justify="between">
                  <PickButton label="Travel By" icon="route" value={mode} options={[{ value: 'walk', label: 'Walking' }, { value: 'drive', label: 'Driving' }]} on_change={(value) => { set_mode(value); set_options([]); }} />
                  <Button disabled={!from && !to} onClick={reset}>Clear</Button>
                </Row>
                <Row justify="between">
                  <Button variant="primary" loading={busy} disabled={!from || !to} onClick={find}>Find Routes</Button>
                </Row>
                {options.length > 0 ? (
                  <ul className="route_list" aria-label="Route options">
                    {options.map((item, index) => (
                      <li key={item.id}>
                        <button type="button" className={`route_option${item.id === chosen ? ' route_option_on' : ''}`} aria-pressed={item.id === chosen} onClick={() => set_chosen(item.id)}>
                          <strong>{index === 0 ? 'Fastest' : `Option ${index + 1}`}</strong>
                          <span>{format_number(item.distance_m / 1000, 2)} km, {format_minutes(item.minutes)}</span>
                          <span className={item.exposure > 0 ? 'route_warn' : 'muted'}>
                            {item.exposure > 0 ? `Passes ${item.passes.length} hotspot${item.passes.length === 1 ? '' : 's'}: ${item.passes.map((spot) => spot.name).slice(0, 2).join(', ')}` : 'No hotspots'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <p className="muted">Import roads in Admin, Map Data.</p>
            )}
          </aside>
        </div>
      )}

      <h3>Suspects</h3>
      {suspects.loading && !suspects.data ? (
        <SkeletonRows count={3} height="3rem" />
      ) : suspects.error && !suspects.data ? (
        <ErrorState error={suspects.error} on_retry={suspects.reload} />
      ) : (
        <DataTable
          rows={suspects.data?.suspects ?? []}
          row_key={(row) => `${row.kind}_${row.person_id}`}
          min_width="48rem"
          empty_icon="users"
          empty_title="No Suspects"
          columns={[
            { key: 'person', header: 'Person', plain: true, render: (row) => (row.person ? <Link to={`/registry/people/${row.person.id}`}>{row.person.full_name}</Link> : 'Unknown') },
            { key: 'kind', header: 'Type', align: 'center', plain: true, render: (row) => (row.kind === 'source' ? 'Possible Source' : 'Contact') },
            { key: 'risk', header: 'Risk', align: 'center', plain: true, render: (row) => <Tag value={row.band} label={format_percent(row.risk)} /> },
            { key: 'case', header: 'Case', align: 'center', plain: true, render: (row) => case_by_id.get(row.case_person_id)?.full_name ?? 'Unknown' },
            { key: 'road', header: 'By Road', align: 'center', plain: true, render: (row) => (row.road_m === null ? 'N/A' : `${format_number(row.road_m / 1000, 2)} km`) },
            {
              key: 'show',
              header: 'Map',
              align: 'actions',
              plain: true,
              render: (row) =>
                row.lat !== null && row.lng !== null ? (
                  <Button small onClick={() => { set_selected(PERSON_BASE + row.person_id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Show</Button>
                ) : (
                  <span className="muted">No Location</span>
                ),
            },
          ]}
        />
      )}

      {hotspots.data && hotspots.data.items.length > 0 ? (
        <>
          <h3>Hotspots</h3>
          <DataTable
            rows={hotspots.data.items}
            row_key={(row) => row.place_id}
            min_width="44rem"
            columns={[
              { key: 'place', header: 'Place', render: (row) => <Link to={`/registry/places/${row.place_id}`}>{row.place?.name ?? 'Place'}</Link>, plain: true },
              { key: 'infectious_visitors', header: 'Infectious', align: 'center', plain: true },
              { key: 'exposed_people', header: 'Exposed', align: 'center', plain: true },
              { key: 'exposure_minutes', header: 'Shared Time', align: 'center', plain: true, render: (row) => format_minutes(row.exposure_minutes) },
              { key: 'closed', header: 'Status', align: 'center', plain: true, render: (row) => (row.place?.is_closed ? <Tag value="high" label="Closed" /> : <Tag value="ok" label="Open" />) },
            ]}
          />
        </>
      ) : hotspots.data ? (
        <EmptyState icon="pin" title="No Hotspots" body="Places show here once infectious people visit them." />
      ) : null}
    </section>
  );
}
