import type { Db } from '../db/connection.js';
import { MINUTE_MS } from '../utils/time.js';
import type { Distance, Mask, Setting } from './constants.js';
import type {
  CaseRow,
  ContactEvent,
  ContactRow,
  DiseaseRow,
  PersonRow,
  PlaceRow,
  QuarantineRow,
  TestRow,
  VisitRow,
} from './model.js';

const MIN_OVERLAP_MIN = 10;
const HOUSEHOLD_DAILY_MINUTES = 480;
const DEDUPE_WINDOW_MS = 60 * MINUTE_MS;
const MAX_VISITS_PER_PLACE = 3000;

const CROWDED_TYPES = new Set(['market', 'mall', 'church', 'park', 'transport']);

const PLACE_SETTING: Record<string, Setting> = {
  home: 'household',
  school: 'school',
  workplace: 'workplace',
  hospital: 'healthcare',
  clinic: 'healthcare',
  church: 'religious',
  transport: 'transport',
  restaurant: 'social',
  gym: 'social',
  park: 'community',
  market: 'community',
  mall: 'community',
  government: 'workplace',
  barangay_hall: 'community',
  other: 'community',
};

export interface Network {
  disease: DiseaseRow;
  persons: Map<number, PersonRow>;
  places: Map<number, PlaceRow>;
  events: ContactEvent[];
  adjacency: Map<number, ContactEvent[]>;
  cases: Map<number, CaseRow>;
  case_list: CaseRow[];
  tests: Map<number, TestRow[]>;
  isolation_start: Map<number, string>;
  households: Map<number, number[]>;
}

const ts = (iso: string) => Date.parse(iso);
const other_end = (event: ContactEvent, id: number) => (event.a === id ? event.b : event.a);

export const other_person = other_end;

const case_rank = (status: string) =>
  status === 'confirmed' ? 4 : status === 'probable' ? 3 : status === 'suspected' ? 2 : status === 'recovered' || status === 'deceased' ? 1 : 0;

function derive_visit_events(visits: VisitRow[], places: Map<number, PlaceRow>, reported_keys: Set<string>): ContactEvent[] {
  const by_place = new Map<number, VisitRow[]>();
  for (const visit of visits) {
    const list = by_place.get(visit.place_id);
    if (list) list.push(visit);
    else by_place.set(visit.place_id, [visit]);
  }

  const events: ContactEvent[] = [];
  for (const [place_id, list] of by_place) {
    const place = places.get(place_id);
    if (!place || place.type === 'home') continue;
    const sorted = list.sort((x, y) => ts(x.arrived_at) - ts(y.arrived_at)).slice(0, MAX_VISITS_PER_PLACE);
    const setting = PLACE_SETTING[place.type] ?? 'community';

    for (let i = 0; i < sorted.length; i += 1) {
      const first = sorted[i];
      const first_end = ts(first.departed_at);
      for (let j = i + 1; j < sorted.length; j += 1) {
        const second = sorted[j];
        const second_start = ts(second.arrived_at);
        if (second_start >= first_end) break;
        if (second.person_id === first.person_id) continue;
        const overlap_end = Math.min(first_end, ts(second.departed_at));
        const minutes = Math.round((overlap_end - second_start) / MINUTE_MS);
        if (minutes < MIN_OVERLAP_MIN) continue;

        const low = Math.min(first.person_id, second.person_id);
        const high = Math.max(first.person_id, second.person_id);
        const bucket = Math.floor(second_start / DEDUPE_WINDOW_MS);
        if (reported_keys.has(`${low}:${high}:${place_id}:${bucket}`) || reported_keys.has(`${low}:${high}:${place_id}:${bucket - 1}`)) continue;

        const masked = first.mask_worn + second.mask_worn;
        const mask: Mask = masked === 2 ? 'both' : masked === 1 ? 'one' : 'none';
        const distance: Distance = place.is_indoor === 1 && !CROWDED_TYPES.has(place.type) ? 'near' : 'far';
        events.push({
          a: low,
          b: high,
          at: second_start,
          duration_min: minutes,
          distance,
          mask,
          setting,
          place_id,
          source: 'derived',
        });
      }
    }
  }
  return events;
}

export function build_network(db: Db, disease_id?: number): Network {
  const disease = (
    disease_id
      ? db.prepare('SELECT * FROM disease WHERE id = ?').get(disease_id)
      : db.prepare('SELECT * FROM disease ORDER BY id LIMIT 1').get()
  ) as DiseaseRow | undefined;
  if (!disease) throw new Error('no disease configured');

  const persons = new Map<number, PersonRow>(
    (db.prepare('SELECT * FROM person').all() as PersonRow[]).map((row) => [row.id, row]),
  );
  const places = new Map<number, PlaceRow>(
    (db.prepare('SELECT * FROM place').all() as PlaceRow[]).map((row) => [row.id, row]),
  );
  const contacts = db.prepare('SELECT * FROM contact').all() as ContactRow[];
  const visits = db.prepare('SELECT * FROM visit').all() as VisitRow[];

  const events: ContactEvent[] = [];
  const reported_keys = new Set<string>();
  for (const row of contacts) {
    if (!persons.has(row.person_a_id) || !persons.has(row.person_b_id)) continue;
    const low = Math.min(row.person_a_id, row.person_b_id);
    const high = Math.max(row.person_a_id, row.person_b_id);
    const at = ts(row.contact_at);
    if (row.place_id) reported_keys.add(`${low}:${high}:${row.place_id}:${Math.floor(at / DEDUPE_WINDOW_MS)}`);
    events.push({
      a: low,
      b: high,
      at,
      duration_min: row.duration_min,
      distance: row.distance,
      mask: row.mask,
      setting: row.setting,
      place_id: row.place_id,
      source: 'reported',
    });
  }

  events.push(...derive_visit_events(visits, places, reported_keys));

  const households = new Map<number, number[]>();
  for (const person of persons.values()) {
    if (!person.household_id) continue;
    const list = households.get(person.household_id);
    if (list) list.push(person.id);
    else households.set(person.household_id, [person.id]);
  }
  for (const members of households.values()) {
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        events.push({
          a: Math.min(members[i], members[j]),
          b: Math.max(members[i], members[j]),
          at: null,
          duration_min: HOUSEHOLD_DAILY_MINUTES,
          distance: 'close',
          mask: 'none',
          setting: 'household',
          place_id: null,
          source: 'household',
        });
      }
    }
  }

  const adjacency = new Map<number, ContactEvent[]>();
  for (const id of persons.keys()) adjacency.set(id, []);
  for (const event of events) {
    adjacency.get(event.a)?.push(event);
    adjacency.get(event.b)?.push(event);
  }

  const case_list = (
    db.prepare(`SELECT * FROM case_record WHERE disease_id = ? AND status <> 'ruled_out'`).all(disease.id) as CaseRow[]
  ).filter((row) => persons.has(row.person_id));
  const cases = new Map<number, CaseRow>();
  for (const row of case_list) {
    const existing = cases.get(row.person_id);
    if (!existing || case_rank(row.status) > case_rank(existing.status)) cases.set(row.person_id, row);
  }

  const tests = new Map<number, TestRow[]>();
  for (const row of db.prepare('SELECT * FROM lab_test WHERE disease_id = ?').all(disease.id) as TestRow[]) {
    const list = tests.get(row.person_id);
    if (list) list.push(row);
    else tests.set(row.person_id, [row]);
  }

  const isolation_start = new Map<number, string>();
  for (const row of db
    .prepare(`SELECT * FROM quarantine WHERE kind = 'isolation' ORDER BY start_date`)
    .all() as QuarantineRow[]) {
    if (!isolation_start.has(row.person_id)) isolation_start.set(row.person_id, row.start_date);
  }

  return { disease, persons, places, events, adjacency, cases, case_list, tests, isolation_start, households };
}

export function pair_key(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}
