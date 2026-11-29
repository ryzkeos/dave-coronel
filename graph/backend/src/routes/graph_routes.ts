import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { require_staff } from '../auth/middleware.js';
import { raise_alert } from '../domain/alerts.js';
import { aggregate, centrality, clusters, exposure_of, hotspots, shortest_hops, strongest_path, transmission_tree } from '../domain/analysis.js';
import { build_network, type Network } from '../domain/network.js';
import { infer_source } from '../domain/source.js';
import { find_suspects, locate } from '../domain/suspects.js';
import { active_road_network } from './map_routes.js';
import { INTERVENTIONS, simulate } from '../domain/simulation.js';
import { sync_person_status } from '../domain/status.js';
import { infectious_window, trace_contacts } from '../domain/tracing.js';
import { bad_request, not_found } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import { add_days, date_of, today_string } from '../utils/time.js';
import { parse_id, validate_body } from '../utils/validate.js';

export const graph_router = Router();

const num = (value: unknown, fallback: number, min: number, max: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && value !== undefined && value !== '' ? Math.min(max, Math.max(min, parsed)) : fallback;
};

const network_for = (req: { query: Record<string, unknown> }): Network => {
  const disease_id = Number(req.query.disease_id);
  return build_network(db, Number.isInteger(disease_id) && disease_id > 0 ? disease_id : undefined);
};

export const person_card = (net: Network, id: number) => {
  const person = net.persons.get(id);
  if (!person) return null;
  const case_row = net.cases.get(id);
  return {
    id,
    full_name: `${person.first_name} ${person.last_name}`,
    status: person.status,
    barangay: person.barangay,
    sex: person.sex,
    birth_date: person.birth_date,
    vaccine_doses: person.vaccine_doses,
    contact_number: person.contact_number,
    household_id: person.household_id,
    case_id: case_row?.id ?? null,
    case_status: case_row?.status ?? null,
    severity: case_row?.severity ?? null,
    lat: person.lat,
    lng: person.lng,
  };
};

const place_card = (net: Network, id: number | null) => {
  if (id === null) return null;
  const place = net.places.get(id);
  return place ? { id, name: place.name, type: place.type, barangay: place.barangay, lat: place.lat, lng: place.lng } : null;
};

graph_router.get('/trace/:person_id', ((req, res) => {
  const person_id = parse_id(req.params.person_id);
  const net = network_for(req);
  if (!net.persons.has(person_id)) throw not_found('person not found');
  const depth = Math.round(num(req.query.depth, 2, 1, 4));
  const min_risk = num(req.query.min_risk, 0.03, 0.005, 0.9);
  const result = trace_contacts(net, person_id, { depth, min_risk });
  if (!result) throw bad_request('not_a_case', 'this person has no active case record, so there is no infectious period to trace');

  const hits = result.hits.map((hit) => ({
    ...hit,
    person: person_card(net, hit.person_id),
    parent: person_card(net, hit.parent_id),
    places: hit.summary.place_ids.map((id) => place_card(net, id)).filter(Boolean),
    path_names: hit.path.map((id) => person_card(net, id)?.full_name ?? 'Unknown'),
  }));
  const nodes = [person_card(net, person_id), ...result.hits.map((hit) => person_card(net, hit.person_id))].filter(Boolean);
  res.json({
    index: person_card(net, person_id),
    disease: net.disease,
    window: { from: new Date(result.window.from).toISOString(), to: new Date(result.window.to).toISOString(), basis: result.window.basis },
    depth: result.depth,
    counts: result.counts,
    by_depth: result.by_depth,
    settings: result.settings,
    hits,
    nodes,
    edges: result.edges,
    places: result.places.map((item) => ({ ...item, place: place_card(net, item.place_id) })),
    households: result.households,
  });
}) as RequestHandler);

const apply_schema = z.object({
  depth: z.number().int().min(1).max(4),
  min_risk: z.number().min(0.005).max(0.9),
  person_ids: z.array(z.number().int().positive()).max(500).optional(),
  isolate_index: z.boolean(),
});

graph_router.post('/trace/:person_id/apply', require_staff, validate_body(apply_schema), ((req, res) => {
  const person_id = parse_id(req.params.person_id);
  const body = req.body as z.infer<typeof apply_schema>;
  const actor = req.user!;
  const net = build_network(db);
  const result = trace_contacts(net, person_id, { depth: body.depth, min_risk: body.min_risk });
  if (!result) throw bad_request('not_a_case', 'this person has no active case record');
  const case_row = net.cases.get(person_id)!;
  const today = today_string();
  const selected = body.person_ids ? new Set(body.person_ids) : null;

  const summary = { quarantines: 0, tasks: 0, alerts: 0, skipped: 0, isolation: false };
  const apply = db.transaction(() => {
    const has_active = db.prepare(`SELECT 1 FROM quarantine WHERE person_id = ? AND status = 'active'`);
    const has_task = db.prepare(`SELECT 1 FROM task WHERE person_id = ? AND case_id = ? AND title = ? AND status = 'open'`);
    const add_task = db.prepare(`INSERT INTO task (person_id, case_id, kind, title, due_date, status, assigned_to, notes) VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`);
    const add_quarantine = db.prepare(
      `INSERT INTO quarantine (person_id, case_id, kind, location, start_date, end_date, status, reason, created_by) VALUES (?, ?, ?, 'home', ?, ?, 'active', ?, ?)`,
    );

    if (body.isolate_index && !has_active.get(person_id)) {
      const base = case_row.onset_date && case_row.onset_date > today ? case_row.onset_date : today;
      add_quarantine.run(person_id, case_row.id, 'isolation', today, add_days(base, net.disease.infectious_days), 'Isolation for a confirmed case', actor.id);
      summary.isolation = true;
      sync_person_status(db, person_id);
    }

    for (const hit of result.hits) {
      if (selected && !selected.has(hit.person_id)) continue;
      if (hit.is_case) {
        summary.skipped += 1;
        continue;
      }
      const name = person_card(net, hit.person_id)?.full_name ?? 'contact';
      const reason = `Exposed to case #${case_row.id} (${hit.band} risk ${(hit.risk * 100).toFixed(0)}%)`;
      if (hit.band !== 'low' && !has_active.get(hit.person_id)) {
        add_quarantine.run(hit.person_id, case_row.id, 'quarantine', today > hit.quarantine_from ? hit.quarantine_from : today, hit.quarantine_end > today ? hit.quarantine_end : add_days(today, 1), reason, actor.id);
        summary.quarantines += 1;
        sync_person_status(db, hit.person_id);
      }
      const title = hit.band === 'low' ? 'Call to monitor for symptoms' : 'Call and arrange a test';
      if (!has_task.get(hit.person_id, case_row.id, title)) {
        add_task.run(hit.person_id, case_row.id, hit.band === 'low' ? 'call' : 'test', title, hit.band === 'low' ? add_days(today, 2) : (hit.test_on > today ? hit.test_on : today), actor.id, reason);
        summary.tasks += 1;
      }
      if (hit.band === 'high' && raise_alert(db, { type: 'high_risk_contact', body: `${name} is a high risk contact of case #${case_row.id}.`, person_id: hit.person_id, case_id: case_row.id, dedupe_key: `contact:${case_row.id}:${hit.person_id}` })) {
        summary.alerts += 1;
      }
    }
    write_audit_log(db, { actor_id: actor.id, action: 'trace.apply', target_type: 'case', target_id: case_row.id });
  });
  apply();
  res.json({ summary });
}) as RequestHandler);

graph_router.get('/network', ((req, res) => {
  const net = network_for(req);
  const graph = aggregate(net);
  const min_risk = num(req.query.min_risk, 0.05, 0, 0.9);
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const barangay = typeof req.query.barangay === 'string' ? req.query.barangay : '';
  const cases_only = req.query.cases_only === 'true';
  const limit = Math.round(num(req.query.limit, 300, 10, 600));

  const scores = new Map(centrality(graph, min_risk).map((row) => [row.person_id, row]));
  const allowed = new Set<number>();
  for (const person of net.persons.values()) {
    if (status && person.status !== status) continue;
    if (barangay && person.barangay !== barangay) continue;
    if (cases_only && !net.cases.has(person.id)) continue;
    allowed.add(person.id);
  }
  const edges = [...graph.pairs.values()].filter((pair) => pair.risk >= min_risk && allowed.has(pair.a) && allowed.has(pair.b));
  const used = new Set<number>();
  for (const pair of edges) {
    used.add(pair.a);
    used.add(pair.b);
  }
  const ranked = [...used].sort((x, y) => (scores.get(y)?.strength ?? 0) - (scores.get(x)?.strength ?? 0)).slice(0, limit);
  const keep = new Set(ranked);
  res.json({
    nodes: ranked.map((id) => ({ ...person_card(net, id), ...scores.get(id) })),
    edges: edges
      .filter((pair) => keep.has(pair.a) && keep.has(pair.b))
      .map((pair) => ({ a: pair.a, b: pair.b, risk: pair.risk, minutes: pair.minutes, settings: pair.settings, events: pair.events })),
    total_people: net.persons.size,
  });
}) as RequestHandler);

graph_router.get('/analysis', ((req, res) => {
  const net = network_for(req);
  const graph = aggregate(net);
  const min_risk = num(req.query.min_risk, 0.05, 0, 0.9);
  const scores = centrality(graph, min_risk);
  const card = (id: number) => person_card(net, id);
  const top = (key: 'degree' | 'strength' | 'betweenness' | 'closeness') =>
    [...scores]
      .sort((x, y) => y[key] - x[key])
      .slice(0, 8)
      .map((row) => ({ ...row, person: card(row.person_id) }));

  const groups = clusters(net, graph, Math.max(min_risk, 0.1));
  const tree = transmission_tree(net);
  const strong_pairs = [...graph.pairs.values()].filter((pair) => pair.risk >= min_risk).length;
  const nodes = graph.nodes.length;
  res.json({
    stats: {
      people: nodes,
      links: strong_pairs,
      density: nodes > 1 ? (2 * strong_pairs) / (nodes * (nodes - 1)) : 0,
      average_degree: nodes ? (2 * strong_pairs) / nodes : 0,
      clusters_with_cases: groups.length,
      largest_cluster: groups.reduce((max, item) => Math.max(max, item.size), 0),
    },
    top_degree: top('degree'),
    top_strength: top('strength'),
    top_betweenness: top('betweenness'),
    top_closeness: top('closeness'),
    articulation: scores.filter((row) => row.is_articulation && row.degree >= 3).sort((x, y) => y.betweenness - x.betweenness).slice(0, 12).map((row) => ({ ...row, person: card(row.person_id) })),
    clusters: groups.slice(0, 10).map((item) => ({
      ...item,
      top_place: place_card(net, item.top_place_id),
      people: item.members.slice(0, 12).map(card),
    })),
    transmission: {
      roots: tree.roots.length,
      r_effective: tree.r_effective,
      mean_secondary: tree.mean_secondary,
      generations: tree.nodes.reduce((max, node) => Math.max(max, node.generation), 0),
      superspreaders: tree.superspreaders.map((id) => ({ person: card(id), secondary: tree.nodes.find((node) => node.person_id === id)?.secondary ?? 0 })),
    },
  });
}) as RequestHandler);

graph_router.get('/path', ((req, res) => {
  const from = parse_id(req.query.from);
  const to = parse_id(req.query.to);
  const net = network_for(req);
  if (!net.persons.has(from) || !net.persons.has(to)) throw not_found('person not found');
  const graph = aggregate(net);
  const strongest = strongest_path(graph, from, to);
  const hops = shortest_hops(graph, from, to);
  res.json({
    strongest: strongest
      ? { probability: strongest.probability, hops: strongest.hops.map((step) => ({ ...step, person: person_card(net, step.person_id) })) }
      : null,
    shortest: hops ? hops.map((id) => person_card(net, id)) : null,
  });
}) as RequestHandler);

graph_router.get('/hotspots', ((req, res) => {
  const net = network_for(req);
  res.json({
    items: hotspots(net).map((spot) => ({
      ...spot,
      place: net.places.get(spot.place_id) ?? null,
      first_at: spot.first_at ? new Date(spot.first_at).toISOString() : null,
      last_at: spot.last_at ? new Date(spot.last_at).toISOString() : null,
    })),
  });
}) as RequestHandler);

graph_router.get('/suspects', ((req, res) => {
  const net = network_for(req);
  const only = req.query.case_person_id ? parse_id(req.query.case_person_id) : undefined;
  if (only !== undefined && !net.persons.has(only)) throw not_found('person not found');
  const focus_id = req.query.focus_person_id ? parse_id(req.query.focus_person_id) : undefined;
  const result = find_suspects(net, only);
  const roads = active_road_network();
  const cases = result.case_ids.map((id) => ({ ...person_card(net, id), ...locate(net, id, []) }));
  const case_at = new Map(cases.map((item) => [item.id, item]));
  let measured = 0;
  const suspects = result.suspects.map((item) => {
    const origin = case_at.get(item.case_person_id);
    let road_m: number | null = null;
    let walk_minutes: number | null = null;
    if (roads && measured < 60 && item.lat !== null && item.lng !== null && origin?.lat != null && origin.lng != null) {
      measured += 1;
      const trip = roads.route([item.lat, item.lng], [origin.lat, origin.lng], 'walk');
      if (trip.found) {
        road_m = trip.distance_m;
        walk_minutes = trip.minutes;
      }
    }
    const nearness = road_m === null ? 0 : Math.exp(-road_m / 1500);
    return {
      ...item,
      person: person_card(net, item.person_id),
      places: item.place_ids.map((id) => place_card(net, id)).filter(Boolean),
      road_m,
      walk_minutes,
      priority: Math.round(item.risk * (1 + 0.25 * nearness) * 1000) / 1000,
    };
  });
  suspects.sort((a, b) => b.priority - a.priority);
  const focus = focus_id !== undefined && net.persons.has(focus_id) ? { ...person_card(net, focus_id), ...locate(net, focus_id, []) } : null;
  res.json({ cases, suspects, unplaced: result.unplaced, focus });
}) as RequestHandler);

graph_router.get('/tree', ((req, res) => {
  const net = network_for(req);
  const tree = transmission_tree(net);
  res.json({
    nodes: tree.nodes.map((node) => ({ ...node, person: person_card(net, node.person_id) })),
    roots: tree.roots,
    r_effective: tree.r_effective,
    mean_secondary: tree.mean_secondary,
    superspreaders: tree.superspreaders,
  });
}) as RequestHandler);

graph_router.get('/source/:person_id', ((req, res) => {
  const person_id = parse_id(req.params.person_id);
  const net = network_for(req);
  if (!net.persons.has(person_id)) throw not_found('person not found');
  const result = infer_source(net, person_id);
  if (!result) throw bad_request('not_a_case', 'this person has no case record to trace back from');
  const window = infectious_window(net, person_id);
  res.json({
    person: person_card(net, person_id),
    exposure_from: date_of(new Date(result.exposure_from).toISOString()),
    exposure_to: date_of(new Date(result.exposure_to).toISOString()),
    community_acquired: result.community_acquired,
    infectious_basis: window?.basis ?? null,
    candidates: result.candidates.map((item) => ({
      ...item,
      person: person_card(net, item.person_id),
      places: item.place_ids.map((id) => place_card(net, id)).filter(Boolean),
    })),
    exposure_places: result.exposure_places.map((item) => ({ ...item, place: place_card(net, item.place_id) })),
  });
}) as RequestHandler);

graph_router.post('/source/:person_id/accept', require_staff, validate_body(z.object({ infected_by_id: z.number().int().positive().nullable() })), ((req, res) => {
  const person_id = parse_id(req.params.person_id);
  const { infected_by_id } = req.body as { infected_by_id: number | null };
  const row = db.prepare(`SELECT id FROM case_record WHERE person_id = ? AND status <> 'ruled_out' ORDER BY id DESC LIMIT 1`).get(person_id) as { id: number } | undefined;
  if (!row) throw not_found('case not found');
  if (infected_by_id === person_id) throw bad_request('invalid_source', 'a person cannot infect themselves');
  db.prepare('UPDATE case_record SET infected_by_id = ? WHERE id = ?').run(infected_by_id, row.id);
  write_audit_log(db, { actor_id: req.user!.id, action: 'case.link_source', target_type: 'case', target_id: row.id });
  res.json({ ok: true });
}) as RequestHandler);

graph_router.get('/exposure/:person_id', ((req, res) => {
  const person_id = parse_id(req.params.person_id);
  const net = network_for(req);
  if (!net.persons.has(person_id)) throw not_found('person not found');
  const result = exposure_of(net, person_id);
  res.json({
    combined: result.combined,
    sources: result.risks.map((item) => ({
      ...item,
      last_at: item.last_at ? new Date(item.last_at).toISOString() : null,
      person: person_card(net, item.source_id),
    })),
  });
}) as RequestHandler);

const simulation_schema = z.object({
  days: z.number().int().min(7).max(120),
  runs: z.number().int().min(1).max(100),
  seed: z.number().int().min(1).max(2_000_000_000),
  transmission_scale: z.number().min(0.1).max(5),
  intervention: z.enum(INTERVENTIONS),
  compliance: z.number().min(0).max(1),
  trace_delay_days: z.number().int().min(0).max(14),
  coverage: z.number().min(0).max(1),
  hotspot_count: z.number().int().min(0).max(10),
  seed_person_ids: z.array(z.number().int().positive()).max(50),
  disease_id: z.number().int().positive().optional(),
});

graph_router.post('/simulate', validate_body(simulation_schema), ((req, res) => {
  const { disease_id, ...input } = req.body as z.infer<typeof simulation_schema>;
  const net = build_network(db, disease_id);
  const result = simulate(net, input);
  res.json({ ...result, seeds: result.seeds.map((id) => person_card(net, id)) });
}) as RequestHandler);
