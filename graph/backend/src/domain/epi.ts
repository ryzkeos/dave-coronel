import type { Db } from '../db/connection.js';
import { add_days, days_between, today_string } from '../utils/time.js';
import type { CaseRow, DiseaseRow, PersonRow } from './model.js';

export interface EpiDay {
  date: string;
  new_cases: number;
  average_7d: number;
  cumulative: number;
  active: number;
}

export interface EpiSummary {
  curve: EpiDay[];
  total_cases: number;
  active_cases: number;
  recovered: number;
  deceased: number;
  hospitalized: number;
  new_last_7d: number;
  new_prev_7d: number;
  growth_rate: number | null;
  doubling_days: number | null;
  r_estimate: number | null;
  case_fatality: number | null;
  severity: Record<string, number>;
  by_barangay: { barangay: string; cases: number; active: number; people: number; attack_rate: number }[];
  by_age: { group: string; cases: number }[];
  by_sex: { sex: string; cases: number }[];
}

const AGE_GROUPS: [string, number, number][] = [
  ['0 to 17', 0, 17],
  ['18 to 29', 18, 29],
  ['30 to 44', 30, 44],
  ['45 to 59', 45, 59],
  ['60 and above', 60, 200],
];

export function age_on(birth_date: string, on: string): number {
  const birth = new Date(`${birth_date}T00:00:00Z`);
  const date = new Date(`${on}T00:00:00Z`);
  let age = date.getUTCFullYear() - birth.getUTCFullYear();
  if (date.getUTCMonth() < birth.getUTCMonth() || (date.getUTCMonth() === birth.getUTCMonth() && date.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age;
}

const case_date = (row: CaseRow) => row.onset_date ?? row.confirmed_date ?? row.reported_date;
const counts_as_case = (row: CaseRow) => row.status !== 'ruled_out';

export function epi_summary(db: Db, disease: DiseaseRow, days = 45): EpiSummary {
  const today = today_string();
  const cases = (db.prepare('SELECT * FROM case_record WHERE disease_id = ?').all(disease.id) as CaseRow[]).filter(counts_as_case);
  const persons = new Map((db.prepare('SELECT * FROM person').all() as PersonRow[]).map((row) => [row.id, row]));

  const start = add_days(today, -(days - 1));
  const per_day = new Map<string, number>();
  for (const row of cases) {
    const date = case_date(row);
    per_day.set(date, (per_day.get(date) ?? 0) + 1);
  }
  const before_start = cases.filter((row) => case_date(row) < start).length;

  const curve: EpiDay[] = [];
  let cumulative = before_start;
  for (let offset = 0; offset < days; offset += 1) {
    const date = add_days(start, offset);
    const new_cases = per_day.get(date) ?? 0;
    cumulative += new_cases;
    let window_sum = 0;
    for (let back = 0; back < 7; back += 1) window_sum += per_day.get(add_days(date, -back)) ?? 0;
    const active = cases.filter((row) => {
      const onset = case_date(row);
      if (onset > date) return false;
      if (row.outcome_date && row.outcome_date <= date) return false;
      return days_between(onset, date) <= disease.infectious_days + disease.incubation_max_days;
    }).length;
    curve.push({ date, new_cases, average_7d: window_sum / 7, cumulative, active });
  }

  const sum_range = (from_offset: number, to_offset: number) => {
    let total = 0;
    for (let back = from_offset; back <= to_offset; back += 1) total += per_day.get(add_days(today, -back)) ?? 0;
    return total;
  };
  const last_7 = sum_range(0, 6);
  const prev_7 = sum_range(7, 13);
  const serial_interval = (disease.incubation_min_days + disease.incubation_max_days) / 2;
  const growth = prev_7 > 0 ? last_7 / prev_7 : null;
  const growth_rate = growth !== null && last_7 > 0 ? Math.log(growth) / 7 : null;
  const r_estimate = growth !== null && last_7 > 0 ? Math.max(0, growth) ** (serial_interval / 7) : null;
  const doubling_days = growth_rate !== null && growth_rate > 0.001 ? Math.log(2) / growth_rate : null;

  const severity: Record<string, number> = {};
  const barangay = new Map<string, { cases: number; active: number }>();
  const people_by_barangay = new Map<string, number>();
  for (const person of persons.values()) people_by_barangay.set(person.barangay, (people_by_barangay.get(person.barangay) ?? 0) + 1);
  const ages = new Map<string, number>(AGE_GROUPS.map(([group]) => [group, 0]));
  const sexes = new Map<string, number>();
  let active_cases = 0;
  let recovered = 0;
  let deceased = 0;
  let hospitalized = 0;

  for (const row of cases) {
    severity[row.severity] = (severity[row.severity] ?? 0) + 1;
    const person = persons.get(row.person_id);
    const is_active = row.status === 'confirmed' || row.status === 'probable' || row.status === 'suspected';
    if (is_active) active_cases += 1;
    if (row.status === 'recovered') recovered += 1;
    if (row.status === 'deceased') deceased += 1;
    if (row.hospitalized && is_active) hospitalized += 1;
    if (!person) continue;
    const entry = barangay.get(person.barangay) ?? { cases: 0, active: 0 };
    entry.cases += 1;
    if (is_active) entry.active += 1;
    barangay.set(person.barangay, entry);
    const age = age_on(person.birth_date, today);
    const group = AGE_GROUPS.find(([, low, high]) => age >= low && age <= high)?.[0];
    if (group) ages.set(group, (ages.get(group) ?? 0) + 1);
    sexes.set(person.sex, (sexes.get(person.sex) ?? 0) + 1);
  }

  const resolved = recovered + deceased;
  return {
    curve,
    total_cases: cases.length,
    active_cases,
    recovered,
    deceased,
    hospitalized,
    new_last_7d: last_7,
    new_prev_7d: prev_7,
    growth_rate,
    doubling_days,
    r_estimate,
    case_fatality: resolved > 0 ? deceased / resolved : null,
    severity,
    by_barangay: [...barangay]
      .map(([name, entry]) => {
        const people = people_by_barangay.get(name) ?? 0;
        return { barangay: name, cases: entry.cases, active: entry.active, people, attack_rate: people ? entry.cases / people : 0 };
      })
      .sort((x, y) => y.cases - x.cases),
    by_age: [...ages].map(([group, count]) => ({ group, cases: count })),
    by_sex: [...sexes].map(([sex, count]) => ({ sex, cases: count })),
  };
}
