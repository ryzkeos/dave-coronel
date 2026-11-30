import { hash_password } from '../auth/password.js';
import { db } from '../db/connection.js';
import { apply_schema } from '../db/schema.js';
import { COMORBIDITIES, FIRST_NAMES_F, FIRST_NAMES_M, SURNAMES, WORK_TITLES } from './reference.js';
import { load_area, type AreaPlace } from './area_files.js';
import { raise_alert } from '../domain/alerts.js';
import { run_jobs } from '../domain/jobs.js';
import { build_network } from '../domain/network.js';
import type { ContactEvent } from '../domain/model.js';
import { edge_risk } from '../domain/risk.js';
import { sync_all_statuses } from '../domain/status.js';
import { trace_contacts } from '../domain/tracing.js';
import { add_days, date_of, days_between, today_string } from '../utils/time.js';

const mode = process.argv.includes('--reset') ? 'reset' : process.argv.includes('--info') ? 'info' : 'admin';

const DATA_TABLES = ['alert', 'audit_log', 'checkin', 'task', 'quarantine', 'lab_test', 'case_record', 'contact', 'visit', 'person', 'place', 'household', 'disease'];
const ALL_TABLES = ['map_graph', 'map_area', ...DATA_TABLES, 'session', '"user"'];

apply_schema(db);

function wipe(tables: string[]) {
  for (const table of tables) db.exec(`DELETE FROM ${table}`);
  db.exec(`DELETE FROM sqlite_sequence`);
}

const env_value = (name: string, fallback: string) => process.env[name] || fallback;

function make_rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let random = make_rng(20261127);
const chance = (probability: number) => random() < probability;
const int = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
const weighted = <T>(items: [T, number][]): T => {
  const total = items.reduce((sum, [, weight]) => sum + weight, 0);
  let cursor = random() * total;
  for (const [item, weight] of items) {
    cursor -= weight;
    if (cursor <= 0) return item;
  }
  return items[items.length - 1][0];
};
const jitter = (value: number, amount: number) => value + (random() - 0.5) * 2 * amount;

const today = today_string();
const START = add_days(today, -42);
const local_iso = (ymd: string, hour: number, minute: number) => new Date(`${ymd}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+08:00`).toISOString();
const weekday = (ymd: string) => new Date(`${ymd}T00:00:00Z`).getUTCDay();

async function ensure_user(name: string, email: string, password: string, role: string) {
  const found = db.prepare(`SELECT id FROM "user" WHERE email = ?`).get(email) as { id: number } | undefined;
  if (found) return { id: found.id, created: false };
  const hash = await hash_password(password);
  const id = Number(db.prepare(`INSERT INTO "user" (name, email, password_hash, role) VALUES (?, ?, ?, ?)`).run(name, email, hash, role).lastInsertRowid);
  return { id, created: true };
}

async function seed_admin() {
  return ensure_user(env_value('SEED_ADMIN_NAME', 'John Ruenz'), env_value('SEED_ADMIN_EMAIL', 'admin@local.com'), env_value('SEED_ADMIN_PASSWORD', 'admin777'), 'admin');
}

async function seed_users() {
  const admin = await seed_admin();
  const tracer_password = env_value('SEED_TRACER_PASSWORD', 'tracer777');
  const tracer_a = await ensure_user('Maria Lourdes Santos', 'tracer@contact-tracing.local', tracer_password, 'tracer');
  const tracer_b = await ensure_user('Jun Dela Pena', 'tracer2@contact-tracing.local', tracer_password, 'tracer');
  await ensure_user('Health Office Viewer', 'viewer@contact-tracing.local', env_value('SEED_VIEWER_PASSWORD', 'viewer777'), 'viewer');
  return { admin: admin.id, tracers: [tracer_a.id, tracer_b.id] };
}

function seed_diseases() {
  const insert = db.prepare(
    `INSERT INTO disease (name, code, transmission, incubation_min_days, incubation_max_days, presymptomatic_days, infectious_days, quarantine_days, close_contact_minutes, base_transmissibility, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const covid = Number(insert.run('COVID-19', 'U07.1', 'airborne', 2, 10, 2, 10, 14, 15, 0.3, 'Respiratory illness. Contacts within 2 days before onset to 10 days after onset are traced.').lastInsertRowid);
  const flu = Number(insert.run('Influenza A (H1N1)', 'J10', 'droplet', 1, 4, 1, 7, 5, 15, 0.25, 'Seasonal respiratory illness with a short incubation period.').lastInsertRowid);
  const measles = Number(insert.run('Measles', 'B05', 'airborne', 7, 21, 4, 8, 21, 5, 0.8, 'Highly contagious. Susceptible contacts are monitored for 21 days.').lastInsertRowid);
  return { covid, flu, measles };
}

interface PersonSeed {
  id: number;
  age: number;
  barangay: string;
  household_id: number;
  sex: 'female' | 'male';
  workplace_id: number | null;
  school_id: number | null;
  market_id: number | null;
  church_id: number | null;
  terminal_id: number | null;
}

interface Hub {
  place: AreaPlace;
  slots: number;
}

const pools = new Map<string, AreaPlace[]>();
const type_of = new Map<number, string>();
let area_places: AreaPlace[] = [];
let hubs: Hub[] = [];
let index_hub_id: number | null = null;

const pool = (...types: string[]) => types.flatMap((type) => pools.get(type) ?? []);
const shuffled = <T>(list: readonly T[]): T[] => [...list].sort(() => random() - 0.5);
const distance = (a: { lat: number; lng: number }, lat: number, lng: number) => (a.lat - lat) ** 2 + (a.lng - lng) ** 2;
const nearest = (list: AreaPlace[], lat: number, lng: number): AreaPlace | null => {
  let best: AreaPlace | null = null;
  let best_distance = Infinity;
  for (const item of list) {
    const d = distance(item, lat, lng);
    if (d < best_distance) {
      best = item;
      best_distance = d;
    }
  }
  return best;
};
const nearby = (list: AreaPlace[], lat: number, lng: number, count: number): AreaPlace | null => {
  const close = [...list].sort((x, y) => distance(x, lat, lng) - distance(y, lat, lng)).slice(0, count);
  return close.length ? pick(close) : null;
};

const HUB_PLAN: [string, number[]][] = [
  ['workplace', [12, 8, 6, 6, 3, 3]],
  ['government', [6]],
  ['hospital', [5, 3]],
  ['school', [4, 2, 2, 2]],
  ['transport', [3]],
  ['market', [3, 2]],
  ['mall', [3]],
  ['barangay_hall', [2, 2]],
];

function seed_places() {
  const area = load_area(db);
  area_places = area.places;
  for (const place of area_places) {
    type_of.set(place.id, place.type);
    (pools.get(place.type) ?? pools.set(place.type, []).get(place.type)!).push(place);
  }
  for (const [type, plan] of HUB_PLAN) {
    const list = shuffled(pools.get(type) ?? []);
    plan.forEach((slots, index) => {
      const place = list[index];
      if (!place) return;
      hubs.push({ place, slots });
    });
  }
  if (hubs.length === 0) {
    for (const place of shuffled(area_places).slice(0, 12)) hubs.push({ place, slots: 4 });
  }
  index_hub_id = hubs.reduce((best, hub) => (hub.slots > best.slots ? hub : best), hubs[0]).place.id;
  console.log(`area loaded from osm files: ${area_places.length} places in ${area.barangays.length} barangays, ${hubs.length} workplaces used for mockup people`);
}

const people: PersonSeed[] = [];

function seed_people() {
  const insert_household = db.prepare('INSERT INTO household (name, address, barangay, lat, lng) VALUES (?, ?, ?, ?, ?)');
  const insert_person = db.prepare(
    `INSERT INTO person (first_name, last_name, sex, birth_date, contact_number, email, address, barangay, lat, lng, household_id, occupation, workplace_id, is_healthcare_worker, vaccine_doses, last_vaccine_date, comorbidities, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const slots = new Map<number, number>(hubs.map((hub) => [hub.place.id, hub.slots]));
  const streets = ['Rizal', 'Mabini', 'Bonifacio', 'Luna', 'Del Pilar', 'Quezon', 'Aguinaldo', 'Sampaguita', 'Narra', 'Mahogany'];
  const schools = pool('school');
  const markets = pool('market');
  const churches = pool('church');
  const terminals = pool('transport');

  const compositions: [string, number][] = [
    ['couple_kids', 30],
    ['single_parent', 10],
    ['extended', 16],
    ['couple', 8],
    ['single', 14],
    ['roommates', 8],
    ['elderly', 10],
  ];

  const make_person = (household_id: number, barangay: string, address: string, lat: number, lng: number, age: number, surname: string, role: 'adult' | 'child' | 'elder') => {
    const sex = chance(0.5) ? 'female' : 'male';
    const first_name = sex === 'female' ? pick(FIRST_NAMES_F) : pick(FIRST_NAMES_M);
    const birth = add_days(today, -(age * 365 + int(0, 364)));
    let school_id: number | null = null;
    let workplace_id: number | null = null;
    let occupation = '';

    if (age >= 6 && age <= 21) {
      school_id = nearby(schools, lat, lng, 3)?.id ?? null;
      occupation = 'Student';
    } else if (role === 'adult' && chance(0.78)) {
      const open = [...slots].filter(([, left]) => left > 0);
      if (open.length > 0) {
        const total = open.reduce((sum, [, left]) => sum + left, 0);
        let cursor = random() * total;
        for (const [id, left] of open) {
          cursor -= left;
          if (cursor <= 0) {
            workplace_id = id;
            break;
          }
        }
        workplace_id ??= open[0][0];
        slots.set(workplace_id, (slots.get(workplace_id) ?? 1) - 1);
        occupation = pick(WORK_TITLES[type_of.get(workplace_id) ?? 'other'] ?? ['Staff']);
      }
    }
    if (!occupation) occupation = role === 'elder' ? 'Retired' : age < 6 ? '' : 'Homemaker';

    const doses = age < 5 ? 0 : weighted<number>([[0, 0.08], [1, 0.08], [2, 0.34], [3, 0.38], [4, 0.12]]);
    const last_vaccine = doses > 0 ? add_days(today, -int(40, 620)) : null;
    const comorbid = role === 'elder' ? (chance(0.65) ? pick(COMORBIDITIES) : '') : role === 'adult' && chance(0.14) ? pick(COMORBIDITIES) : '';
    const healthcare = workplace_id !== null && type_of.get(workplace_id) === 'hospital' ? 1 : 0;
    const contact_number = age >= 15 ? `09${int(10, 99)}${int(1000000, 9999999)}` : '';
    const email = age >= 18 && chance(0.4) ? `${first_name.toLowerCase().replace(/[^a-z]/g, '')}.${surname.toLowerCase().replace(/[^a-z]/g, '')}${int(1, 99)}@example.test` : '';
    const result = insert_person.run(
      first_name, surname, sex, birth, contact_number, email, address, barangay, jitter(lat, 0.0002), jitter(lng, 0.0002), household_id, occupation,
      workplace_id, healthcare, doses, last_vaccine, comorbid, '',
    );
    people.push({
      id: Number(result.lastInsertRowid),
      age,
      barangay,
      household_id,
      sex,
      workplace_id,
      school_id,
      market_id: nearby(markets, lat, lng, 2)?.id ?? null,
      church_id: nearby(churches, lat, lng, 2)?.id ?? null,
      terminal_id: nearby(terminals, lat, lng, 2)?.id ?? null,
    });
  };

  for (let index = 0; index < 44; index += 1) {
    const anchor = area_places[index % area_places.length];
    const lat = jitter(anchor.lat, 0.003);
    const lng = jitter(anchor.lng, 0.003);
    const barangay = nearest(area_places, lat, lng)?.barangay ?? anchor.barangay;
    const surname = pick(SURNAMES);
    const address = `${int(1, 240)} ${pick(streets)} St., ${barangay}`;
    const household_id = Number(insert_household.run(`${surname} household`, address, barangay, lat, lng).lastInsertRowid);
    const kind = weighted(compositions);
    const adult = () => make_person(household_id, barangay, address, lat, lng, int(24, 56), surname, 'adult');
    const child = () => make_person(household_id, barangay, address, lat, lng, int(2, 20), surname, 'child');
    const elder = () => make_person(household_id, barangay, address, lat, lng, int(62, 84), surname, 'elder');

    if (kind === 'couple_kids') {
      adult();
      adult();
      for (let i = int(1, 3); i > 0; i -= 1) child();
    } else if (kind === 'single_parent') {
      adult();
      for (let i = int(1, 2); i > 0; i -= 1) child();
    } else if (kind === 'extended') {
      adult();
      adult();
      elder();
      for (let i = int(1, 2); i > 0; i -= 1) child();
    } else if (kind === 'couple') {
      adult();
      adult();
    } else if (kind === 'single') {
      adult();
    } else if (kind === 'roommates') {
      for (let i = int(2, 3); i > 0; i -= 1) adult();
    } else {
      elder();
      elder();
    }
  }
}

function seed_visits() {
  const insert = db.prepare('INSERT INTO visit (person_id, place_id, arrived_at, departed_at, mask_worn) VALUES (?, ?, ?, ?, ?)');
  const person_place = db.prepare('SELECT workplace_id FROM person WHERE id = ?');
  const leisure = pool('park', 'mall');
  const eateries = pool('restaurant');
  const gyms = pool('gym');
  const clinics = pool('clinic', 'hospital');

  const add = (person_id: number, place_id: number | null, day: string, start_h: number, start_m: number, minutes: number, mask_rate: number) => {
    if (place_id === null) return;
    const arrive = new Date(local_iso(day, start_h, start_m));
    const depart = new Date(arrive.getTime() + minutes * 60 * 1000);
    insert.run(person_id, place_id, arrive.toISOString(), depart.toISOString(), chance(mask_rate) ? 1 : 0);
  };
  const any = (list: AreaPlace[]) => (list.length ? pick(list).id : null);

  db.transaction(() => {
    for (let offset = 0; offset <= 42; offset += 1) {
      const day = add_days(START, offset);
      const dow = weekday(day);
      const is_weekend = dow === 0 || dow === 6;
      for (const person of people) {
        const row = person_place.get(person.id) as { workplace_id: number | null };
        if (!is_weekend) {
          const base_place = row.workplace_id ?? person.school_id;
          if (base_place && chance(0.92)) {
            const start = int(7, 8) * 60 + (chance(0.5) ? 0 : int(5, 40));
            add(person.id, base_place, day, Math.floor(start / 60), start % 60, int(7, 9) * 60 + int(0, 30), 0.82);
            if (chance(0.25)) add(person.id, person.terminal_id, day, 6, int(20, 50), int(12, 22), 0.85);
          }
        }
        if (person.age >= 10 && chance(0.16)) add(person.id, person.market_id, day, int(8, 16), int(0, 40), int(25, 55), 0.8);
        if (dow === 0 && person.age >= 5 && chance(0.42)) add(person.id, person.church_id, day, pick([7, 9, 17]), int(0, 8), 70, 0.7);
        if (is_weekend && chance(0.18)) add(person.id, any(leisure), day, int(14, 16), int(0, 30), int(80, 150), 0.65);
        if (person.age >= 15 && chance(0.06)) add(person.id, any(eateries), day, int(18, 20), int(0, 30), int(40, 80), 0.1);
        if (person.age >= 18 && person.age <= 45 && chance(0.05)) add(person.id, any(gyms), day, int(17, 19), int(0, 30), int(50, 90), 0.2);
        if (chance(0.012)) add(person.id, any(clinics), day, int(8, 11), int(0, 50), int(30, 70), 0.95);
      }
    }
  })();
}

function seed_contacts(tracer_ids: number[]) {
  const insert = db.prepare(
    `INSERT INTO contact (person_a_id, person_b_id, contact_at, duration_min, distance, mask, setting, place_id, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const by_workplace = new Map<number, PersonSeed[]>();
  const by_school = new Map<number, PersonSeed[]>();
  const by_barangay = new Map<string, PersonSeed[]>();
  const add_to = <K>(map: Map<K, PersonSeed[]>, key: K, person: PersonSeed) => (map.get(key) ?? map.set(key, []).get(key)!).push(person);
  for (const person of people) {
    if (person.workplace_id !== null) add_to(by_workplace, person.workplace_id, person);
    if (person.school_id !== null) add_to(by_school, person.school_id, person);
    add_to(by_barangay, person.barangay, person);
  }
  db.transaction(() => {
    for (let offset = 0; offset <= 42; offset += 1) {
      const day = add_days(START, offset);
      for (const person of people) {
        if (!chance(0.07)) continue;
        const group =
          person.workplace_id !== null && chance(0.55)
            ? { list: by_workplace.get(person.workplace_id)!, setting: 'workplace' as const, place: person.workplace_id }
            : person.school_id !== null && chance(0.6)
              ? { list: by_school.get(person.school_id)!, setting: 'school' as const, place: person.school_id }
              : { list: by_barangay.get(person.barangay)!, setting: 'social' as const, place: null };
        const other = pick(group.list);
        if (!other || other.id === person.id) continue;
        const at = local_iso(day, int(9, 20), int(0, 55));
        insert.run(person.id, other.id, at, int(10, 120), weighted<'close' | 'near' | 'far'>([['close', 4], ['near', 5], ['far', 2]]), weighted<'none' | 'one' | 'both'>([['none', 3], ['one', 3], ['both', 5]]), group.setting, group.place, '', pick(tracer_ids));
      }
    }
  })();
}

interface Infection {
  person_id: number;
  infected_day: string;
  by: number | null;
  setting: string;
  asymptomatic: boolean;
  onset_day: string | null;
  infectious_from: string;
  infectious_to: string;
  detect_day: string | null;
}

function run_outbreak(covid_id: number, attempt: number): Map<number, Infection> {
  random = make_rng(7000 + attempt * 131);
  const net = build_network(db, covid_id);
  const { disease } = net;
  const risks = new Map<ContactEvent, number>();
  const by_day = new Map<string, ContactEvent[]>();
  const household_events: ContactEvent[] = [];
  for (const event of net.events) {
    risks.set(event, edge_risk(event, { disease, place: event.place_id ? net.places.get(event.place_id) : undefined, target: net.persons.get(event.b) }));
    if (event.at === null) household_events.push(event);
    else {
      const key = date_of(new Date(event.at).toISOString());
      (by_day.get(key) ?? by_day.set(key, []).get(key)!).push(event);
    }
  }

  const candidates = people.filter((person) => person.workplace_id === index_hub_id && person.age < 45);
  const index = pick(candidates.length ? candidates : people);
  const infections = new Map<number, Infection>();
  const infect = (person_id: number, day: string, by: number | null, setting: string, forced_asymptomatic?: boolean) => {
    const asymptomatic = forced_asymptomatic ?? chance(0.22);
    const incubation = int(disease.incubation_min_days, disease.incubation_max_days);
    const onset_day = asymptomatic ? null : add_days(day, incubation);
    const infectious_from = asymptomatic ? add_days(day, 3) : add_days(day, Math.max(1, incubation - disease.presymptomatic_days));
    const infectious_to = asymptomatic ? add_days(day, 3 + disease.infectious_days) : add_days(day, incubation + disease.infectious_days);
    infections.set(person_id, {
      person_id,
      infected_day: day,
      by,
      setting,
      asymptomatic,
      onset_day,
      infectious_from,
      infectious_to,
      detect_day: onset_day ? add_days(onset_day, int(1, 3)) : null,
    });
  };

  const first_day = add_days(today, -34);
  infect(index.id, first_day, null, 'travel', false);

  for (let offset = 0; offset <= 34; offset += 1) {
    const day = add_days(first_day, offset);
    const fresh: [number, number, string][] = [];
    for (const source of infections.values()) {
      if (day < source.infectious_from || day > source.infectious_to) continue;
      const isolated = source.detect_day !== null && day > source.detect_day;
      const events = [...(net.adjacency.get(source.person_id) ?? [])];
      for (const event of events) {
        const other = event.a === source.person_id ? event.b : event.a;
        if (infections.has(other)) continue;
        const risk = risks.get(event) ?? 0;
        let probability = 0;
        if (event.at === null) probability = Math.min(0.6, risk * 0.22);
        else if (!isolated && date_of(new Date(event.at).toISOString()) === day) probability = Math.min(0.8, risk * 2.1);
        if (probability > 0 && chance(probability)) fresh.push([other, source.person_id, event.setting]);
      }
    }
    for (const [person_id, by, setting] of fresh) if (!infections.has(person_id)) infect(person_id, day, by, setting);
  }
  void household_events;
  void by_day;

  for (const item of infections.values()) {
    if (item.asymptomatic && item.by !== null) {
      const source = infections.get(item.by);
      if (source?.detect_day && chance(0.6)) item.detect_day = add_days(source.detect_day, 5);
    }
  }
  return infections;
}

function pick_outbreak(covid_id: number): Map<number, Infection> {
  let best: Map<number, Infection> | null = null;
  let best_gap = Infinity;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const result = run_outbreak(covid_id, attempt);
    const detected = [...result.values()].filter((item) => item.detect_day !== null && item.detect_day <= today).length;
    const gap = Math.abs(detected - 32) + Math.abs(result.size - detected - 10) * 0.2;
    if (detected >= 24 && detected <= 42 && result.size <= 70) return result;
    if (gap < best_gap) {
      best = result;
      best_gap = gap;
    }
  }
  return best!;
}

const SYMPTOMS = ['Fever', 'Cough', 'Sore throat', 'Loss of smell', 'Body aches', 'Fatigue', 'Headache', 'Runny nose', 'Shortness of breath'];
const LABS = ['City Health Office Laboratory', 'District Hospital Laboratory', 'Private Medical Laboratory'];

function write_cases(covid_id: number, infections: Map<number, Infection>, users: { admin: number; tracers: number[] }) {
  const person_info = new Map(
    (db.prepare('SELECT id, birth_date FROM person').all() as { id: number; birth_date: string }[]).map((row) => [row.id, Math.floor(days_between(row.birth_date, today) / 365.25)]),
  );
  const insert_case = db.prepare(
    `INSERT INTO case_record (person_id, disease_id, status, severity, detection, onset_date, reported_date, confirmed_date, outcome_date, symptoms, hospitalized, hospital_id, infected_by_id, source_note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insert_test = db.prepare(`INSERT INTO lab_test (person_id, disease_id, test_type, taken_at, result, lab_name) VALUES (?, ?, ?, ?, ?, ?)`);
  const insert_quarantine = db.prepare(
    `INSERT INTO quarantine (person_id, case_id, kind, location, start_date, end_date, status, reason, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const detected = [...infections.values()].filter((item) => item.detect_day !== null && item.detect_day <= today).sort((x, y) => x.detect_day!.localeCompare(y.detect_day!));
  const case_ids = new Map<number, number>();

  db.transaction(() => {
    for (const item of detected) {
      const age = person_info.get(item.person_id) ?? 30;
      const severity = item.asymptomatic
        ? 'asymptomatic'
        : age >= 65
          ? weighted<string>([['mild', 30], ['moderate', 30], ['severe', 25], ['critical', 15]])
          : age >= 45
            ? weighted<string>([['mild', 50], ['moderate', 30], ['severe', 15], ['critical', 5]])
            : weighted<string>([['mild', 70], ['moderate', 25], ['severe', 5]]);
      const anchor = item.onset_day ?? add_days(item.infected_day, 4);
      let status = 'confirmed';
      let outcome: string | null = null;
      if ((severity === 'critical' && chance(0.6)) || (severity === 'severe' && age >= 55 && chance(0.12))) {
        const death = add_days(anchor, int(8, 13));
        if (death <= today) {
          status = 'deceased';
          outcome = death;
        }
      }
      if (status === 'confirmed' && add_days(anchor, 14) <= today) {
        status = 'recovered';
        outcome = add_days(anchor, 14);
      }
      const hospitalized = severity === 'severe' || severity === 'critical' || (severity === 'moderate' && chance(0.3)) ? 1 : 0;
      const infector = item.by !== null ? infections.get(item.by) : undefined;
      const infector_detected = infector?.detect_day && infector.detect_day <= item.detect_day!;
      const detection = item.by === null ? 'index' : item.asymptomatic ? 'screening' : infector_detected ? 'contact_traced' : 'community';
      const symptoms = item.asymptomatic ? '' : [...SYMPTOMS].sort(() => random() - 0.5).slice(0, int(2, 5)).join(', ');
      const linked = infector?.detect_day && infector.detect_day <= today ? item.by : null;
      const note = item.by === null ? 'Index case. Recent travel and works at the largest workplace.' : `Likely exposure through ${item.setting} contact.`;
      const result = insert_case.run(
        item.person_id, covid_id, status, severity, detection, item.onset_day, item.detect_day, item.detect_day, outcome, symptoms, hospitalized,
        hospitalized && pool('hospital').length ? pick(pool('hospital')).id : null, linked, note,
      );
      const case_id = Number(result.lastInsertRowid);
      case_ids.set(item.person_id, case_id);

      insert_test.run(item.person_id, covid_id, chance(0.7) ? 'rt_pcr' : 'antigen', local_iso(item.detect_day!, 10, int(0, 50)), 'positive', pick(LABS));
      if (status === 'recovered' && outcome) insert_test.run(item.person_id, covid_id, 'rt_pcr', local_iso(outcome, 9, 30), 'negative', pick(LABS));

      const end = add_days(item.detect_day!, 10);
      const iso_status = status === 'confirmed' && end >= today ? 'active' : 'completed';
      insert_quarantine.run(
        item.person_id, case_id, 'isolation', hospitalized ? 'hospital' : chance(0.2) ? 'facility' : 'home', item.detect_day, end, iso_status,
        'Isolation for a confirmed case', pick(users.tracers),
      );
    }
  })();
  return { case_ids, detected };
}

function write_contact_followup(covid_id: number, users: { admin: number; tracers: number[] }, infections: Map<number, Infection>) {
  const net = build_network(db, covid_id);
  const insert_quarantine = db.prepare(
    `INSERT INTO quarantine (person_id, case_id, kind, location, start_date, end_date, status, reason, created_by) VALUES (?, ?, 'quarantine', ?, ?, ?, ?, ?, ?)`,
  );
  const insert_task = db.prepare(`INSERT INTO task (person_id, case_id, kind, title, due_date, status, assigned_to, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const insert_test = db.prepare(`INSERT INTO lab_test (person_id, disease_id, test_type, taken_at, result, lab_name) VALUES (?, ?, ?, ?, ?, ?)`);
  const insert_checkin = db.prepare(
    `INSERT INTO checkin (quarantine_id, person_id, checked_at, temperature_c, symptoms, status, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const plans = new Map<number, { case_id: number; start: string; risk: number; band: string }>();
  for (const [person_id, case_row] of net.cases) {
    const detect = case_row.confirmed_date ?? case_row.reported_date;
    if (!detect || case_row.disease_id !== covid_id) continue;
    const trace = trace_contacts(net, person_id, { depth: 1, min_risk: 0.08 });
    if (!trace) continue;
    for (const hit of trace.hits) {
      if (hit.is_case || net.cases.has(hit.person_id)) continue;
      const existing = plans.get(hit.person_id);
      if (!existing || detect < existing.start) plans.set(hit.person_id, { case_id: case_row.id, start: detect, risk: hit.risk, band: hit.band });
    }
  }

  const quarantine_ids: { id: number; person_id: number; start: string; end: string; active: boolean; band: string; case_id: number }[] = [];
  db.transaction(() => {
    for (const [person_id, plan] of plans) {
      if (!chance(plan.band === 'high' ? 0.92 : 0.7)) continue;
      const start = plan.start > today ? today : plan.start;
      const end = add_days(start, 14);
      const active = end >= today;
      const result = insert_quarantine.run(
        person_id, plan.case_id, chance(0.1) ? 'facility' : 'home', start, end, active ? 'active' : 'completed',
        `Exposed to case #${plan.case_id} (${plan.band} risk ${(plan.risk * 100).toFixed(0)}%)`, pick(users.tracers),
      );
      quarantine_ids.push({ id: Number(result.lastInsertRowid), person_id, start, end, active, band: plan.band, case_id: plan.case_id });

      if (add_days(start, 5) <= today && chance(0.75)) {
        insert_test.run(person_id, covid_id, 'rt_pcr', local_iso(add_days(start, 5), 9, int(0, 50)), 'negative', pick(LABS));
        insert_task.run(person_id, plan.case_id, 'test', 'Day 5 test', add_days(start, 5), 'done', pick(users.tracers), 'Completed. Negative result.');
      } else if (active) {
        insert_task.run(person_id, plan.case_id, 'test', 'Day 5 test', add_days(start, 5), 'open', pick(users.tracers), 'Arrange a test for this contact.');
      }
      if (active) insert_task.run(person_id, plan.case_id, 'monitor', 'Daily symptom monitoring', today, 'open', pick(users.tracers), '');
    }

    for (const record of quarantine_ids.filter((item) => item.active)) {
      for (let offset = 0; offset <= days_between(record.start, today); offset += 1) {
        const day = add_days(record.start, offset);
        if (day === today && chance(0.35)) continue;
        if (chance(0.08)) continue;
        const symptomatic = chance(0.035);
        insert_checkin.run(
          record.id, record.person_id, local_iso(day, 8, int(0, 59)), symptomatic ? 37.9 : Number((36.3 + random() * 0.8).toFixed(1)),
          symptomatic ? 'Cough, sore throat' : '', symptomatic ? 'symptomatic' : 'ok', '', pick(users.tracers),
        );
      }
    }
  })();

  const candidates = quarantine_ids.filter((item) => item.active && item.band === 'high').slice(0, 3);
  const insert_case = db.prepare(
    `INSERT INTO case_record (person_id, disease_id, status, severity, detection, onset_date, reported_date, symptoms, infected_by_id, source_note)
     VALUES (?, ?, 'suspected', 'mild', 'contact_traced', ?, ?, 'Cough, sore throat, mild fever', ?, 'Reported symptoms during quarantine monitoring.')`,
  );
  for (const record of candidates) {
    const source_person = (db.prepare('SELECT person_id FROM case_record WHERE id = ?').get(record.case_id) as { person_id: number }).person_id;
    insert_case.run(record.person_id, covid_id, add_days(today, -1), today, source_person);
    insert_test.run(record.person_id, covid_id, 'rt_pcr', local_iso(today, 9, 15), 'pending', pick(LABS));
    insert_checkin.run(record.id, record.person_id, local_iso(today, 8, 5), 37.9, 'Cough, sore throat', 'symptomatic', '', pick(users.tracers));
  }

  const spare = [...plans.keys()].filter((id) => !candidates.some((item) => item.person_id === id)).slice(-2);
  const insert_ruled = db.prepare(
    `INSERT INTO case_record (person_id, disease_id, status, severity, detection, reported_date, symptoms, source_note) VALUES (?, ?, 'ruled_out', 'mild', 'community', ?, 'Sore throat', 'Two negative tests. Symptoms were from allergies.')`,
  );
  for (const person_id of spare) {
    insert_ruled.run(person_id, covid_id, add_days(today, -6));
    insert_test.run(person_id, covid_id, 'rt_pcr', local_iso(add_days(today, -6), 10, 0), 'negative', pick(LABS));
    insert_test.run(person_id, covid_id, 'antigen', local_iso(add_days(today, -4), 10, 0), 'negative', pick(LABS));
  }

  const overdue = db.prepare(`SELECT id FROM task WHERE status = 'open' ORDER BY id LIMIT 2`).all() as { id: number }[];
  for (const row of overdue) db.prepare('UPDATE task SET due_date = ? WHERE id = ?').run(add_days(today, -2), row.id);
  void infections;
}

function write_other_diseases(flu_id: number, measles_id: number, covid_ids: Set<number>) {
  const adults = people.filter((person) => person.age >= 18 && !covid_ids.has(person.id));
  const insert_case = db.prepare(
    `INSERT INTO case_record (person_id, disease_id, status, severity, detection, onset_date, reported_date, confirmed_date, outcome_date, symptoms, source_note)
     VALUES (?, ?, ?, ?, 'community', ?, ?, ?, ?, ?, '')`,
  );
  const insert_test = db.prepare(`INSERT INTO lab_test (person_id, disease_id, test_type, taken_at, result, lab_name) VALUES (?, ?, 'rapid', ?, 'positive', ?)`);
  const flu_people = [...adults].sort(() => random() - 0.5).slice(0, 5);
  flu_people.forEach((person, index) => {
    const onset = add_days(today, -(3 + index * 4));
    const recovered = add_days(onset, 7) <= today;
    insert_case.run(person.id, flu_id, recovered ? 'recovered' : 'confirmed', 'mild', onset, onset, onset, recovered ? add_days(onset, 7) : null, 'Fever, cough, body aches');
    insert_test.run(person.id, flu_id, local_iso(onset, 11, 0), pick(LABS));
  });
  const kids = people.filter((person) => person.school_id !== null && person.age < 13 && !covid_ids.has(person.id)).slice(0, 3);
  kids.forEach((person, index) => {
    const onset = add_days(today, -(2 + index));
    insert_case.run(person.id, measles_id, 'confirmed', 'moderate', onset, onset, onset, null, 'Fever, rash, red eyes');
    insert_test.run(person.id, measles_id, local_iso(onset, 11, 0), pick(LABS));
  });
}

async function seed_information() {
  wipe(DATA_TABLES);
  const users = await seed_users();
  const diseases = seed_diseases();
  seed_places();
  seed_people();
  seed_visits();
  seed_contacts(users.tracers);
  const infections = pick_outbreak(diseases.covid);
  const { case_ids, detected } = write_cases(diseases.covid, infections, users);
  write_contact_followup(diseases.covid, users, infections);
  write_other_diseases(diseases.flu, diseases.measles, new Set([...infections.keys()]));
  sync_all_statuses(db);

  for (const item of detected.slice(-4)) {
    const case_id = case_ids.get(item.person_id)!;
    const name = db.prepare(`SELECT first_name || ' ' || last_name AS name FROM person WHERE id = ?`).get(item.person_id) as { name: string };
    raise_alert(db, { type: 'new_case', body: `New confirmed case: ${name.name}. Start contact tracing.`, person_id: item.person_id, case_id, dedupe_key: `case:${case_id}:confirmed` });
  }
  run_jobs(db);

  const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number }).count;
  console.log(
    `mockup data loaded: ${count('person')} people, ${count('household')} households, ${count('place')} places, ${count('visit')} visits, ${count('contact')} contacts, ${count('case_record')} cases, ${count('lab_test')} tests, ${count('quarantine')} quarantine records, ${count('alert')} alerts`,
  );
}

async function main() {
  if (mode === 'reset') {
    wipe(ALL_TABLES);
    console.log('database wiped. run npm run seed to create the admin account.');
  } else if (mode === 'info') {
    await seed_information();
    console.log('accounts: admin, tracer and viewer use the passwords from the env file.');
  } else {
    const admin = await seed_admin();
    console.log(admin.created ? `admin account created: ${env_value('SEED_ADMIN_EMAIL', 'admin@local.com')}` : 'admin account already exists.');
  }
  db.close();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
