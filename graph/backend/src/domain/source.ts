import { DAY_MS } from '../utils/time.js';
import type { ContactEvent } from './model.js';
import { other_person, type Network } from './network.js';
import { combine_risks, edge_risk } from './risk.js';
import { infectious_window } from './tracing.js';

export interface SourceCandidate {
  person_id: number;
  score: number;
  confidence: number;
  risk: number;
  serial_interval_days: number | null;
  events: number;
  settings: string[];
  place_ids: number[];
  already_linked: boolean;
}

export interface SourceInference {
  person_id: number;
  exposure_from: number;
  exposure_to: number;
  candidates: SourceCandidate[];
  exposure_places: { place_id: number; infectious_visitors: number; minutes: number }[];
  community_acquired: boolean;
}

const onset_ms = (net: Network, person_id: number): number | null => {
  const case_row = net.cases.get(person_id);
  const date = case_row?.onset_date ?? case_row?.confirmed_date ?? case_row?.reported_date;
  return date ? Date.parse(`${date}T00:00:00Z`) : null;
};

export function infer_source(net: Network, person_id: number): SourceInference | null {
  const own_onset = onset_ms(net, person_id);
  if (own_onset === null) return null;
  const { disease } = net;
  const exposure_from = own_onset - disease.incubation_max_days * DAY_MS;
  const exposure_to = own_onset - disease.incubation_min_days * DAY_MS;
  const mean_interval = (disease.incubation_min_days + disease.incubation_max_days) / 2;
  const spread = Math.max(1.5, (disease.incubation_max_days - disease.incubation_min_days) / 2);
  const linked = net.cases.get(person_id)?.infected_by_id ?? null;

  const by_candidate = new Map<number, ContactEvent[]>();
  for (const event of net.adjacency.get(person_id) ?? []) {
    const candidate = other_person(event, person_id);
    if (candidate === person_id || !net.cases.has(candidate)) continue;
    const window = infectious_window(net, candidate);
    if (!window) continue;
    const at = event.at;
    const within_exposure = at === null ? true : at >= exposure_from && at <= exposure_to + DAY_MS;
    const within_infectious = at === null ? true : at >= window.from && at <= window.to;
    if (!within_exposure || !within_infectious) continue;
    const list = by_candidate.get(candidate);
    if (list) list.push(event);
    else by_candidate.set(candidate, [event]);
  }

  const raw: SourceCandidate[] = [];
  for (const [candidate_id, events] of by_candidate) {
    const candidate_onset = onset_ms(net, candidate_id);
    if (candidate_onset !== null && candidate_onset > own_onset) continue;
    const risks = events.map((event) =>
      edge_risk(event, {
        disease,
        place: event.place_id ? net.places.get(event.place_id) : undefined,
        target: net.persons.get(person_id),
        source_asymptomatic: net.cases.get(candidate_id)?.severity === 'asymptomatic',
      }),
    );
    const risk = combine_risks(risks);
    const interval = candidate_onset === null ? null : (own_onset - candidate_onset) / DAY_MS;
    const plausibility = interval === null ? 0.5 : Math.max(0.15, Math.exp(-((interval - mean_interval) ** 2) / (2 * spread ** 2)));
    raw.push({
      person_id: candidate_id,
      score: risk * plausibility,
      confidence: 0,
      risk,
      serial_interval_days: interval,
      events: events.length,
      settings: [...new Set(events.map((event) => event.setting))],
      place_ids: [...new Set(events.flatMap((event) => (event.place_id ? [event.place_id] : [])))],
      already_linked: candidate_id === linked,
    });
  }
  raw.sort((x, y) => y.score - x.score);
  const total = raw.reduce((sum, item) => sum + item.score, 0) || 1;
  for (const item of raw) item.confidence = item.score / total;

  const case_people = new Set(net.cases.keys());
  const place_stats = new Map<number, { visitors: Set<number>; minutes: number }>();
  for (const event of net.adjacency.get(person_id) ?? []) {
    if (!event.place_id || event.at === null) continue;
    if (event.at < exposure_from || event.at > exposure_to + DAY_MS) continue;
    const other = other_person(event, person_id);
    if (!case_people.has(other)) continue;
    const entry = place_stats.get(event.place_id) ?? { visitors: new Set<number>(), minutes: 0 };
    entry.visitors.add(other);
    entry.minutes += event.duration_min;
    place_stats.set(event.place_id, entry);
  }

  return {
    person_id,
    exposure_from,
    exposure_to,
    candidates: raw.slice(0, 8),
    exposure_places: [...place_stats]
      .map(([place_id, entry]) => ({ place_id, infectious_visitors: entry.visitors.size, minutes: entry.minutes }))
      .sort((x, y) => y.infectious_visitors - x.infectious_visitors),
    community_acquired: raw.length === 0 || raw[0].confidence < 0.35,
  };
}
