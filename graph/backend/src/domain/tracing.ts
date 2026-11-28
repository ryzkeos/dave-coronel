import { DAY_MS, add_days, date_of, today_string } from '../utils/time.js';
import { MinHeap } from './min_heap.js';
import type { CaseRow, ContactEvent, PersonRow } from './model.js';
import { other_person, pair_key, type Network } from './network.js';
import { combine_risks, edge_risk, risk_band, type RiskBand } from './risk.js';

export interface InfectiousWindow {
  from: number;
  to: number;
  basis: string;
}

const day_ms = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);

export function infectious_window(net: Network, person_id: number): InfectiousWindow | null {
  const case_row = net.cases.get(person_id);
  if (!case_row || case_row.status === 'ruled_out') return null;
  const { disease } = net;

  let anchor: string | null = case_row.onset_date;
  let basis = 'symptom onset';
  let from_offset = disease.presymptomatic_days;
  if (!anchor) {
    const positive = (net.tests.get(person_id) ?? [])
      .filter((test) => test.result === 'positive')
      .sort((x, y) => x.taken_at.localeCompare(y.taken_at))[0];
    anchor = positive ? date_of(positive.taken_at) : (case_row.confirmed_date ?? case_row.reported_date);
    basis = positive ? 'first positive test' : 'report date';
    from_offset = 2;
  }

  const from = day_ms(anchor) - from_offset * DAY_MS;
  let to = day_ms(anchor) + (disease.infectious_days + 1) * DAY_MS;
  const isolation = net.isolation_start.get(person_id);
  if (isolation) to = Math.min(to, day_ms(add_days(isolation, 1)));
  return { from, to, basis };
}

export interface ContactSummary {
  events: number;
  total_minutes: number;
  first_at: number | null;
  last_at: number | null;
  settings: string[];
  place_ids: number[];
  closest: string;
  masks: string;
  risk: number;
}

function summarize(events: ContactEvent[], risks: number[]): ContactSummary {
  const settings = new Set<string>();
  const places = new Set<number>();
  let total = 0;
  let first: number | null = null;
  let last: number | null = null;
  let closest = 'far';
  const mask_counts = { none: 0, one: 0, both: 0 };
  for (const event of events) {
    settings.add(event.setting);
    if (event.place_id) places.add(event.place_id);
    total += event.duration_min;
    if (event.at !== null) {
      first = first === null ? event.at : Math.min(first, event.at);
      last = last === null ? event.at : Math.max(last, event.at);
    }
    if (event.distance === 'close' || (event.distance === 'near' && closest === 'far')) closest = event.distance;
    mask_counts[event.mask] += 1;
  }
  const masks =
    mask_counts.none >= mask_counts.one && mask_counts.none >= mask_counts.both ? 'none' : mask_counts.both >= mask_counts.one ? 'both' : 'one';
  return {
    events: events.length,
    total_minutes: total,
    first_at: first,
    last_at: last,
    settings: [...settings],
    place_ids: [...places],
    closest,
    masks,
    risk: combine_risks(risks),
  };
}

function edge_events_between(net: Network, source_id: number, target_id: number): ContactEvent[] {
  return (net.adjacency.get(source_id) ?? []).filter((event) => other_person(event, source_id) === target_id);
}

export function pair_risk(
  net: Network,
  source_id: number,
  target_id: number,
  eligible: (event: ContactEvent) => boolean,
): { summary: ContactSummary; events: ContactEvent[] } | null {
  const source_case = net.cases.get(source_id);
  const target = net.persons.get(target_id);
  const events = edge_events_between(net, source_id, target_id).filter(eligible);
  if (events.length === 0) return null;
  const asymptomatic = source_case?.severity === 'asymptomatic';
  const risks = events.map((event) =>
    edge_risk(event, {
      disease: net.disease,
      place: event.place_id ? net.places.get(event.place_id) : undefined,
      target,
      source_asymptomatic: asymptomatic,
    }),
  );
  return { summary: summarize(events, risks), events };
}

export interface TraceHit {
  person_id: number;
  depth: number;
  risk: number;
  band: RiskBand;
  parent_id: number;
  path: number[];
  summary: ContactSummary;
  is_case: boolean;
  recommendation: 'quarantine_and_test' | 'test_and_monitor' | 'monitor';
  quarantine_from: string;
  quarantine_end: string;
  test_on: string;
}

export interface TraceEdge {
  a: number;
  b: number;
  risk: number;
  minutes: number;
  settings: string[];
}

export interface TraceResult {
  index_id: number;
  window: InfectiousWindow;
  depth: number;
  hits: TraceHit[];
  edges: TraceEdge[];
  places: { place_id: number; contacts: number }[];
  households: { household_id: number; members: number[] }[];
  counts: Record<RiskBand, number> & { total: number };
  by_depth: Record<number, number>;
  settings: Record<string, number>;
}

export interface TraceOptions {
  depth: number;
  min_risk: number;
}

const recommendation_for = (band: RiskBand): TraceHit['recommendation'] =>
  band === 'high' ? 'quarantine_and_test' : band === 'medium' ? 'test_and_monitor' : 'monitor';

export function trace_contacts(net: Network, index_id: number, options: TraceOptions): TraceResult | null {
  const window = infectious_window(net, index_id);
  if (!window) return null;
  const { disease } = net;
  const latency_ms = Math.max(0, disease.incubation_min_days - disease.presymptomatic_days) * DAY_MS;
  const spread_ms = (disease.incubation_max_days + disease.infectious_days) * DAY_MS;

  interface Label {
    risk: number;
    depth: number;
    parent: number;
    arrival: number;
    summary: ContactSummary;
  }

  const best = new Map<number, Label>();
  const settled = new Set<number>();
  const heap = new MinHeap<number>();
  best.set(index_id, { risk: 1, depth: 0, parent: index_id, arrival: window.from, summary: summarize([], []) });
  heap.push(index_id, 0);

  while (heap.size > 0) {
    const popped = heap.pop();
    if (!popped) break;
    const current = popped.item;
    if (settled.has(current)) continue;
    settled.add(current);
    const label = best.get(current)!;
    if (label.depth >= options.depth) continue;

    const eligible =
      current === index_id
        ? (event: ContactEvent) => event.at === null || (event.at >= window.from && event.at <= window.to)
        : (event: ContactEvent) =>
            event.at === null ||
            (event.at >= label.arrival + latency_ms && event.at <= label.arrival + spread_ms);

    const neighbors = new Set<number>();
    for (const event of net.adjacency.get(current) ?? []) neighbors.add(other_person(event, current));

    for (const neighbor of neighbors) {
      if (neighbor === index_id || settled.has(neighbor)) continue;
      const pair = pair_risk(net, current, neighbor, eligible);
      if (!pair) continue;
      const candidate = label.risk * pair.summary.risk;
      if (candidate < options.min_risk * 0.25) continue;
      const existing = best.get(neighbor);
      if (existing && existing.risk >= candidate) continue;
      const arrival = pair.summary.first_at ?? Math.max(window.from, label.arrival);
      best.set(neighbor, {
        risk: candidate,
        depth: label.depth + 1,
        parent: current,
        arrival,
        summary: pair.summary,
      });
      heap.push(neighbor, -candidate);
    }
  }

  const today = today_string();
  const hits: TraceHit[] = [];
  for (const [person_id, label] of best) {
    if (person_id === index_id || label.risk < options.min_risk) continue;
    const path: number[] = [person_id];
    let cursor = person_id;
    while (cursor !== index_id) {
      cursor = best.get(cursor)!.parent;
      path.unshift(cursor);
    }
    const band = risk_band(label.risk);
    const last_contact = label.summary.last_at !== null ? date_of(new Date(label.summary.last_at).toISOString()) : today;
    const base = label.summary.first_at === null ? today : last_contact;
    const quarantine_from = base > today ? today : base;
    hits.push({
      person_id,
      depth: label.depth,
      risk: label.risk,
      band,
      parent_id: label.parent,
      path,
      summary: label.summary,
      is_case: net.cases.has(person_id),
      recommendation: recommendation_for(band),
      quarantine_from,
      quarantine_end: add_days(quarantine_from, disease.quarantine_days),
      test_on: add_days(quarantine_from, 5),
    });
  }
  hits.sort((x, y) => y.risk - x.risk || x.depth - y.depth);

  const member_ids = new Set<number>([index_id, ...hits.map((hit) => hit.person_id)]);
  const edge_map = new Map<string, TraceEdge>();
  for (const event of net.events) {
    if (!member_ids.has(event.a) || !member_ids.has(event.b)) continue;
    const key = pair_key(event.a, event.b);
    const risk = edge_risk(event, {
      disease,
      place: event.place_id ? net.places.get(event.place_id) : undefined,
      target: net.persons.get(event.b),
    });
    const existing = edge_map.get(key);
    if (existing) {
      existing.risk = combine_risks([existing.risk, risk]);
      existing.minutes += event.duration_min;
      if (!existing.settings.includes(event.setting)) existing.settings.push(event.setting);
    } else {
      edge_map.set(key, { a: event.a, b: event.b, risk, minutes: event.duration_min, settings: [event.setting] });
    }
  }

  const place_counts = new Map<number, number>();
  const settings: Record<string, number> = {};
  const counts = { high: 0, medium: 0, low: 0, total: hits.length };
  const by_depth: Record<number, number> = {};
  for (const hit of hits) {
    counts[hit.band] += 1;
    by_depth[hit.depth] = (by_depth[hit.depth] ?? 0) + 1;
    for (const place_id of hit.summary.place_ids) place_counts.set(place_id, (place_counts.get(place_id) ?? 0) + 1);
    for (const setting of hit.summary.settings) settings[setting] = (settings[setting] ?? 0) + 1;
  }

  const household_groups: TraceResult['households'] = [];
  for (const [household_id, members] of net.households) {
    const involved = members.filter((id) => member_ids.has(id));
    if (involved.length > 1 && involved.includes(index_id)) household_groups.push({ household_id, members: involved });
  }

  return {
    index_id,
    window,
    depth: options.depth,
    hits,
    edges: [...edge_map.values()],
    places: [...place_counts].map(([place_id, contacts]) => ({ place_id, contacts })).sort((x, y) => y.contacts - x.contacts),
    households: household_groups,
    counts,
    by_depth,
    settings,
  };
}

export function person_label(person: PersonRow | undefined): string {
  return person ? `${person.first_name} ${person.last_name}` : 'Unknown';
}

export type { CaseRow };
