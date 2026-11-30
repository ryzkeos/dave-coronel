import type { Network } from './network.js';
import { infer_source } from './source.js';
import { trace_contacts } from './tracing.js';

export interface Suspect {
  person_id: number;
  kind: 'contact' | 'source';
  risk: number;
  band: 'high' | 'medium' | 'low';
  depth: number;
  case_person_id: number;
  lat: number | null;
  lng: number | null;
  place_ids: number[];
}

export interface SuspectResult {
  case_ids: number[];
  suspects: Suspect[];
  unplaced: number;
}

const ACTIVE = new Set(['confirmed', 'probable', 'suspected']);
const MAX_CASES = 40;
const MAX_SUSPECTS = 200;

export function locate(net: Network, person_id: number, place_ids: number[]): { lat: number | null; lng: number | null } {
  const person = net.persons.get(person_id);
  if (person && person.lat !== null && person.lng !== null) return { lat: person.lat, lng: person.lng };
  for (const id of place_ids) {
    const place = net.places.get(id);
    if (place) return { lat: place.lat, lng: place.lng };
  }
  for (const event of net.adjacency.get(person_id) ?? []) {
    const place = event.place_id === null ? undefined : net.places.get(event.place_id);
    if (place) return { lat: place.lat, lng: place.lng };
  }
  return { lat: null, lng: null };
}

const band_for = (risk: number): Suspect['band'] => (risk >= 0.25 ? 'high' : risk >= 0.1 ? 'medium' : 'low');

export function find_suspects(net: Network, only_case?: number): SuspectResult {
  const case_ids = only_case
    ? [only_case]
    : net.case_list.filter((row) => ACTIVE.has(row.status)).map((row) => row.person_id).slice(0, MAX_CASES);
  const best = new Map<string, Suspect>();
  const keep = (item: Suspect) => {
    if (item.person_id === item.case_person_id) return;
    const key = `${item.kind}_${item.person_id}`;
    const current = best.get(key);
    if (!current || item.risk > current.risk) best.set(key, item);
  };
  for (const index of case_ids) {
    const trace = trace_contacts(net, index, { depth: 2, min_risk: 0.03 });
    if (trace) {
      for (const hit of trace.hits) {
        if (hit.is_case) continue;
        keep({ person_id: hit.person_id, kind: 'contact', risk: hit.risk, band: hit.band, depth: hit.depth, case_person_id: index, place_ids: hit.summary.place_ids, ...locate(net, hit.person_id, hit.summary.place_ids) });
      }
    }
    const source = infer_source(net, index);
    for (const candidate of source?.candidates.slice(0, 3) ?? []) {
      if (candidate.confidence < 0.15) continue;
      keep({ person_id: candidate.person_id, kind: 'source', risk: candidate.confidence, band: band_for(candidate.confidence), depth: 1, case_person_id: index, place_ids: candidate.place_ids, ...locate(net, candidate.person_id, candidate.place_ids) });
    }
  }
  const all = [...best.values()].sort((a, b) => b.risk - a.risk);
  const placed = all.filter((item) => item.lat !== null && item.lng !== null);
  return { case_ids, suspects: all.slice(0, MAX_SUSPECTS), unplaced: all.length - placed.length };
}
