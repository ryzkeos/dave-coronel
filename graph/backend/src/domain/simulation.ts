import type { Network } from './network.js';
import { aggregate, centrality, hotspots, type Aggregated } from './analysis.js';
import { infectious_window } from './tracing.js';

export const INTERVENTIONS = ['none', 'quarantine_traced', 'close_hotspots', 'vaccinate_central', 'combined'] as const;
export type Intervention = (typeof INTERVENTIONS)[number];

export interface SimulationInput {
  days: number;
  runs: number;
  seed: number;
  transmission_scale: number;
  intervention: Intervention;
  compliance: number;
  trace_delay_days: number;
  coverage: number;
  hotspot_count: number;
  seed_person_ids: number[];
}

export interface SimulationDay {
  day: number;
  susceptible: number;
  exposed: number;
  infectious: number;
  recovered: number;
  quarantined: number;
  new_infections: number;
  infectious_low: number;
  infectious_high: number;
}

export interface SimulationOutcome {
  curve: SimulationDay[];
  peak_day: number;
  peak_infectious: number;
  total_infected: number;
  attack_rate: number;
  population: number;
}

export interface SimulationResult {
  input: SimulationInput;
  scenario: SimulationOutcome;
  baseline: SimulationOutcome | null;
  averted: number | null;
  seeds: number[];
}

const OBSERVED_DAYS = 42;
const VACCINE_EFFICACY = 0.8;
const TRACE_RISK_THRESHOLD = 0.08;

function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const S = 0;
const E = 1;
const I = 2;
const R = 3;

interface Edge {
  to: number;
  daily: number;
  place: number | null;
  strength: number;
}

function build_edges(graph: Aggregated, index: Map<number, number>, closed: Set<number>, scale: number): Edge[][] {
  const lists: Edge[][] = graph.nodes.map(() => []);
  for (const pair of graph.pairs.values()) {
    const closed_place = pair.dominant_place !== null && closed.has(pair.dominant_place);
    const other = closed_place ? 0 : pair.other_risk;
    const per_day_other = 1 - (1 - Math.min(0.95, other * scale)) ** (1 / OBSERVED_DAYS);
    const daily = 1 - (1 - Math.min(0.95, pair.household_risk * scale)) * (1 - per_day_other);
    if (daily <= 0) continue;
    const from = index.get(pair.a)!;
    const to = index.get(pair.b)!;
    lists[from].push({ to, daily, place: pair.dominant_place, strength: pair.risk });
    lists[to].push({ to: from, daily, place: pair.dominant_place, strength: pair.risk });
  }
  return lists;
}

function run_once(
  net: Network,
  graph: Aggregated,
  input: SimulationInput,
  intervention: Intervention,
  run_seed: number,
  hotspot_places: Set<number>,
  central: Set<number>,
): { states: number[][]; quarantined: number[]; new_infections: number[]; infected_total: number } {
  const random = rng(run_seed);
  const index = new Map(graph.nodes.map((id, position) => [id, position]));
  const count = graph.nodes.length;
  const use_close = intervention === 'close_hotspots' || intervention === 'combined';
  const use_trace = intervention === 'quarantine_traced' || intervention === 'combined';
  const use_vaccine = intervention === 'vaccinate_central' || intervention === 'combined';
  const edges = build_edges(graph, index, use_close ? hotspot_places : new Set(), input.transmission_scale);
  const { disease } = net;

  const state = new Array<number>(count).fill(S);
  const days_in_state = new Array<number>(count).fill(0);
  const incubation = new Array<number>(count).fill(0);
  const quarantined_until = new Array<number>(count).fill(-1);
  const traced = new Array<boolean>(count).fill(false);

  if (use_vaccine) {
    for (const id of central) if (random() < VACCINE_EFFICACY) state[index.get(id)!] = R;
  }

  const draw_incubation = () =>
    disease.incubation_min_days + Math.floor(random() * (disease.incubation_max_days - disease.incubation_min_days + 1));

  let infected_total = 0;
  for (const id of input.seed_person_ids) {
    const position = index.get(id);
    if (position === undefined) continue;
    state[position] = I;
    days_in_state[position] = 1;
    infected_total += 1;
  }

  const states: number[][] = [];
  const quarantined: number[] = [];
  const new_infections: number[] = [];

  for (let day = 0; day <= input.days; day += 1) {
    const snapshot = [0, 0, 0, 0];
    let held = 0;
    for (let person = 0; person < count; person += 1) {
      snapshot[state[person]] += 1;
      if (quarantined_until[person] >= day) held += 1;
    }
    states.push(snapshot);
    quarantined.push(held);
    if (day === input.days) {
      new_infections.push(0);
      break;
    }

    const exposures: number[] = [];
    for (let person = 0; person < count; person += 1) {
      if (state[person] !== I) continue;
      if (quarantined_until[person] >= day && random() < input.compliance) continue;
      for (const edge of edges[person]) {
        if (state[edge.to] !== S) continue;
        if (quarantined_until[edge.to] >= day && random() < input.compliance) continue;
        if (random() < edge.daily) exposures.push(edge.to);
      }
    }

    let fresh = 0;
    for (const target of exposures) {
      if (state[target] !== S) continue;
      state[target] = E;
      days_in_state[target] = 0;
      incubation[target] = draw_incubation();
      fresh += 1;
      infected_total += 1;
    }
    new_infections.push(fresh);

    for (let person = 0; person < count; person += 1) {
      if (state[person] === E) {
        days_in_state[person] += 1;
        if (days_in_state[person] >= Math.max(1, incubation[person] - disease.presymptomatic_days)) {
          state[person] = I;
          days_in_state[person] = 0;
        }
      } else if (state[person] === I) {
        days_in_state[person] += 1;
        if (use_trace && !traced[person] && days_in_state[person] >= input.trace_delay_days + 1) {
          traced[person] = true;
          quarantined_until[person] = Math.max(quarantined_until[person], day + disease.infectious_days);
          for (const edge of edges[person]) {
            if (edge.strength >= TRACE_RISK_THRESHOLD && random() < input.compliance) {
              quarantined_until[edge.to] = Math.max(quarantined_until[edge.to], day + disease.quarantine_days);
            }
          }
        }
        if (days_in_state[person] >= disease.infectious_days + disease.presymptomatic_days) state[person] = R;
      }
    }
  }
  return { states, quarantined, new_infections, infected_total };
}

function outcome(
  net: Network,
  graph: Aggregated,
  input: SimulationInput,
  intervention: Intervention,
  hotspot_places: Set<number>,
  central: Set<number>,
): SimulationOutcome {
  const days = input.days;
  const sums = Array.from({ length: days + 1 }, () => ({ s: 0, e: 0, i: 0, r: 0, q: 0, n: 0, infectious: [] as number[] }));
  let infected_sum = 0;
  for (let run = 0; run < input.runs; run += 1) {
    const result = run_once(net, graph, input, intervention, input.seed + run * 7919, hotspot_places, central);
    infected_sum += result.infected_total;
    for (let day = 0; day <= days; day += 1) {
      const cell = sums[day];
      cell.s += result.states[day][S];
      cell.e += result.states[day][E];
      cell.i += result.states[day][I];
      cell.r += result.states[day][R];
      cell.q += result.quarantined[day];
      cell.n += result.new_infections[day];
      cell.infectious.push(result.states[day][I]);
    }
  }
  const runs = input.runs;
  const curve: SimulationDay[] = sums.map((cell, day) => {
    const sorted = cell.infectious.sort((x, y) => x - y);
    return {
      day,
      susceptible: cell.s / runs,
      exposed: cell.e / runs,
      infectious: cell.i / runs,
      recovered: cell.r / runs,
      quarantined: cell.q / runs,
      new_infections: cell.n / runs,
      infectious_low: sorted[Math.floor(sorted.length * 0.1)] ?? 0,
      infectious_high: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))] ?? 0,
    };
  });
  let peak = curve[0];
  for (const day of curve) if (day.infectious > peak.infectious) peak = day;
  const population = graph.nodes.length;
  const total_infected = infected_sum / runs;
  return {
    curve,
    peak_day: peak.day,
    peak_infectious: peak.infectious,
    total_infected,
    attack_rate: population ? total_infected / population : 0,
    population,
  };
}

export function simulate(net: Network, input: SimulationInput): SimulationResult {
  const graph = aggregate(net);
  let seeds = input.seed_person_ids.filter((id) => net.persons.has(id));
  if (seeds.length === 0) {
    seeds = [...net.cases.keys()].filter((id) => {
      const window = infectious_window(net, id);
      return window !== null && window.to >= Date.now() && net.cases.get(id)?.status === 'confirmed';
    });
  }
  if (seeds.length === 0) seeds = [...net.cases.keys()].slice(0, 1);
  const resolved: SimulationInput = { ...input, seed_person_ids: seeds };

  const hotspot_places = new Set(hotspots(net).slice(0, resolved.hotspot_count).map((item) => item.place_id));
  const ranked = centrality(graph)
    .filter((row) => !seeds.includes(row.person_id))
    .sort((x, y) => y.betweenness + y.strength * 0.01 - (x.betweenness + x.strength * 0.01));
  const central = new Set(ranked.slice(0, Math.round(graph.nodes.length * resolved.coverage)).map((row) => row.person_id));

  const scenario = outcome(net, graph, resolved, resolved.intervention, hotspot_places, central);
  const baseline = resolved.intervention === 'none' ? null : outcome(net, graph, resolved, 'none', hotspot_places, central);
  return {
    input: resolved,
    scenario,
    baseline,
    averted: baseline ? baseline.total_infected - scenario.total_infected : null,
    seeds,
  };
}
