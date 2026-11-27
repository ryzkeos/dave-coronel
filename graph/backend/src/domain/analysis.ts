import { MinHeap } from './min_heap.js';
import { pair_key, other_person, type Network } from './network.js';
import { combine_risks, edge_risk } from './risk.js';
import { infectious_window } from './tracing.js';

export interface PairEdge {
  a: number;
  b: number;
  risk: number;
  household_risk: number;
  other_risk: number;
  minutes: number;
  events: number;
  settings: string[];
  place_weights: Map<number, number>;
  dominant_place: number | null;
}

export interface Aggregated {
  nodes: number[];
  pairs: Map<string, PairEdge>;
  neighbors: Map<number, Map<number, PairEdge>>;
}

export function aggregate(net: Network): Aggregated {
  const pairs = new Map<string, PairEdge>();
  const parts = new Map<string, { household: number[]; other: number[] }>();

  for (const event of net.events) {
    const key = pair_key(event.a, event.b);
    const risk = edge_risk(event, {
      disease: net.disease,
      place: event.place_id ? net.places.get(event.place_id) : undefined,
      target: net.persons.get(event.b),
    });
    let pair = pairs.get(key);
    if (!pair) {
      pair = {
        a: event.a,
        b: event.b,
        risk: 0,
        household_risk: 0,
        other_risk: 0,
        minutes: 0,
        events: 0,
        settings: [],
        place_weights: new Map(),
        dominant_place: null,
      };
      pairs.set(key, pair);
      parts.set(key, { household: [], other: [] });
    }
    pair.minutes += event.duration_min;
    pair.events += 1;
    if (!pair.settings.includes(event.setting)) pair.settings.push(event.setting);
    if (event.place_id) pair.place_weights.set(event.place_id, (pair.place_weights.get(event.place_id) ?? 0) + risk);
    parts.get(key)![event.source === 'household' ? 'household' : 'other'].push(risk);
  }

  for (const [key, pair] of pairs) {
    const group = parts.get(key)!;
    pair.household_risk = combine_risks(group.household);
    pair.other_risk = combine_risks(group.other);
    pair.risk = combine_risks([pair.household_risk, pair.other_risk]);
    let top: [number, number] | null = null;
    for (const entry of pair.place_weights) if (!top || entry[1] > top[1]) top = entry;
    pair.dominant_place = top ? top[0] : null;
  }

  const neighbors = new Map<number, Map<number, PairEdge>>();
  for (const id of net.persons.keys()) neighbors.set(id, new Map());
  for (const pair of pairs.values()) {
    neighbors.get(pair.a)?.set(pair.b, pair);
    neighbors.get(pair.b)?.set(pair.a, pair);
  }
  return { nodes: [...net.persons.keys()], pairs, neighbors };
}

export interface Centrality {
  person_id: number;
  degree: number;
  strength: number;
  betweenness: number;
  closeness: number;
  is_articulation: boolean;
}

export function centrality(graph: Aggregated, min_risk = 0): Centrality[] {
  const index = new Map(graph.nodes.map((id, position) => [id, position]));
  const count = graph.nodes.length;
  const adjacent: number[][] = graph.nodes.map((id) =>
    [...(graph.neighbors.get(id) ?? [])].filter(([, pair]) => pair.risk >= min_risk).map(([other]) => index.get(other)!),
  );

  const betweenness = new Array<number>(count).fill(0);
  const closeness = new Array<number>(count).fill(0);

  for (let source = 0; source < count; source += 1) {
    const order: number[] = [];
    const predecessors: number[][] = Array.from({ length: count }, () => []);
    const paths = new Array<number>(count).fill(0);
    const distance = new Array<number>(count).fill(-1);
    paths[source] = 1;
    distance[source] = 0;
    const queue = [source];
    for (let head = 0; head < queue.length; head += 1) {
      const node = queue[head];
      order.push(node);
      for (const next of adjacent[node]) {
        if (distance[next] < 0) {
          distance[next] = distance[node] + 1;
          queue.push(next);
        }
        if (distance[next] === distance[node] + 1) {
          paths[next] += paths[node];
          predecessors[next].push(node);
        }
      }
    }
    const dependency = new Array<number>(count).fill(0);
    for (let position = order.length - 1; position >= 0; position -= 1) {
      const node = order[position];
      for (const pred of predecessors[node]) dependency[pred] += (paths[pred] / paths[node]) * (1 + dependency[node]);
      if (node !== source) betweenness[node] += dependency[node];
    }
    let harmonic = 0;
    for (let node = 0; node < count; node += 1) if (node !== source && distance[node] > 0) harmonic += 1 / distance[node];
    closeness[source] = count > 1 ? harmonic / (count - 1) : 0;
  }

  const articulation = new Set(articulation_points(adjacent).map((position) => graph.nodes[position]));
  const norm = count > 2 ? 1 / ((count - 1) * (count - 2)) : 1;
  return graph.nodes.map((id, position) => {
    const edges = [...(graph.neighbors.get(id) ?? [])].filter(([, pair]) => pair.risk >= min_risk);
    return {
      person_id: id,
      degree: edges.length,
      strength: edges.reduce((sum, [, pair]) => sum + pair.risk, 0),
      betweenness: betweenness[position] * norm,
      closeness: closeness[position],
      is_articulation: articulation.has(id),
    };
  });
}

function articulation_points(adjacent: number[][]): number[] {
  const count = adjacent.length;
  const discovery = new Array<number>(count).fill(-1);
  const low = new Array<number>(count).fill(0);
  const parent = new Array<number>(count).fill(-1);
  const result = new Set<number>();
  let timer = 0;

  for (let root = 0; root < count; root += 1) {
    if (discovery[root] >= 0) continue;
    let root_children = 0;
    const stack: { node: number; cursor: number }[] = [{ node: root, cursor: 0 }];
    discovery[root] = low[root] = timer;
    timer += 1;
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const node = frame.node;
      if (frame.cursor < adjacent[node].length) {
        const next = adjacent[node][frame.cursor];
        frame.cursor += 1;
        if (discovery[next] < 0) {
          parent[next] = node;
          discovery[next] = low[next] = timer;
          timer += 1;
          if (node === root) root_children += 1;
          stack.push({ node: next, cursor: 0 });
        } else if (next !== parent[node]) {
          low[node] = Math.min(low[node], discovery[next]);
        }
      } else {
        stack.pop();
        const up = parent[node];
        if (up >= 0) {
          low[up] = Math.min(low[up], low[node]);
          if (up !== root && low[node] >= discovery[up]) result.add(up);
        }
      }
    }
    if (root_children > 1) result.add(root);
  }
  return [...result];
}

export interface Cluster {
  id: number;
  members: number[];
  case_ids: number[];
  size: number;
  cases: number;
  barangays: { name: string; count: number }[];
  top_place_id: number | null;
  first_onset: string | null;
  last_onset: string | null;
}

export function clusters(net: Network, graph: Aggregated, min_risk: number): Cluster[] {
  const parent = new Map<number, number>(graph.nodes.map((id) => [id, id]));
  const find = (id: number): number => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cursor = id;
    while (parent.get(cursor) !== root) {
      const next = parent.get(cursor)!;
      parent.set(cursor, root);
      cursor = next;
    }
    return root;
  };
  for (const pair of graph.pairs.values()) {
    if (pair.risk < min_risk || !net.cases.has(pair.a) || !net.cases.has(pair.b)) continue;
    const root_a = find(pair.a);
    const root_b = find(pair.b);
    if (root_a !== root_b) parent.set(root_a, root_b);
  }

  const groups = new Map<number, number[]>();
  for (const id of graph.nodes) {
    const root = find(id);
    const list = groups.get(root);
    if (list) list.push(id);
    else groups.set(root, [id]);
  }

  const result: Cluster[] = [];
  let next_id = 1;
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const case_ids = members.filter((id) => net.cases.has(id));
    if (case_ids.length < 2) continue;
    const barangay_counts = new Map<string, number>();
    const place_counts = new Map<number, number>();
    for (const id of members) {
      const name = net.persons.get(id)?.barangay ?? 'Unknown';
      barangay_counts.set(name, (barangay_counts.get(name) ?? 0) + 1);
    }
    const member_set = new Set(members);
    for (const pair of graph.pairs.values()) {
      if (pair.risk < min_risk || !member_set.has(pair.a) || !member_set.has(pair.b) || pair.dominant_place === null) continue;
      place_counts.set(pair.dominant_place, (place_counts.get(pair.dominant_place) ?? 0) + 1);
    }
    let top_place_id: number | null = null;
    let top_count = 0;
    for (const [place_id, count] of place_counts) if (count > top_count) [top_place_id, top_count] = [place_id, count];
    const onsets = case_ids
      .map((id) => net.cases.get(id)?.onset_date ?? net.cases.get(id)?.reported_date ?? '')
      .filter(Boolean)
      .sort();
    result.push({
      id: next_id,
      members: members.sort((x, y) => x - y),
      case_ids,
      size: members.length,
      cases: case_ids.length,
      barangays: [...barangay_counts].map(([name, count]) => ({ name, count })).sort((x, y) => y.count - x.count).slice(0, 4),
      top_place_id,
      first_onset: onsets[0] ?? null,
      last_onset: onsets[onsets.length - 1] ?? null,
    });
    next_id += 1;
  }
  return result.sort((x, y) => y.cases - x.cases || y.size - x.size).map((cluster, position) => ({ ...cluster, id: position + 1 }));
}

export interface PathStep {
  person_id: number;
  risk_from_previous: number;
  minutes: number;
  settings: string[];
}

export interface PathResult {
  hops: PathStep[];
  probability: number;
}

export function strongest_path(graph: Aggregated, from_id: number, to_id: number): PathResult | null {
  if (!graph.neighbors.has(from_id) || !graph.neighbors.has(to_id)) return null;
  const cost = new Map<number, number>([[from_id, 0]]);
  const previous = new Map<number, number>();
  const heap = new MinHeap<number>();
  heap.push(from_id, 0);
  const done = new Set<number>();
  while (heap.size > 0) {
    const popped = heap.pop()!;
    const node = popped.item;
    if (done.has(node)) continue;
    done.add(node);
    if (node === to_id) break;
    for (const [next, pair] of graph.neighbors.get(node) ?? []) {
      if (pair.risk <= 0 || done.has(next)) continue;
      const total = popped.priority - Math.log(pair.risk);
      if (total < (cost.get(next) ?? Infinity)) {
        cost.set(next, total);
        previous.set(next, node);
        heap.push(next, total);
      }
    }
  }
  if (!cost.has(to_id)) return null;
  const ids = [to_id];
  while (ids[0] !== from_id) ids.unshift(previous.get(ids[0])!);
  const hops: PathStep[] = ids.map((id, position) => {
    if (position === 0) return { person_id: id, risk_from_previous: 1, minutes: 0, settings: [] };
    const pair = graph.neighbors.get(ids[position - 1])!.get(id)!;
    return { person_id: id, risk_from_previous: pair.risk, minutes: pair.minutes, settings: pair.settings };
  });
  return { hops, probability: Math.exp(-(cost.get(to_id) ?? 0)) };
}

export function shortest_hops(graph: Aggregated, from_id: number, to_id: number): number[] | null {
  if (!graph.neighbors.has(from_id) || !graph.neighbors.has(to_id)) return null;
  const previous = new Map<number, number>([[from_id, from_id]]);
  const queue = [from_id];
  for (let head = 0; head < queue.length; head += 1) {
    const node = queue[head];
    if (node === to_id) break;
    for (const next of graph.neighbors.get(node)!.keys()) {
      if (previous.has(next)) continue;
      previous.set(next, node);
      queue.push(next);
    }
  }
  if (!previous.has(to_id)) return null;
  const ids = [to_id];
  while (ids[0] !== from_id) ids.unshift(previous.get(ids[0])!);
  return ids;
}

export interface Hotspot {
  place_id: number;
  infectious_visitors: number;
  exposed_people: number;
  exposure_minutes: number;
  risk_score: number;
  first_at: number | null;
  last_at: number | null;
}

export function hotspots(net: Network): Hotspot[] {
  const windows = new Map<number, ReturnType<typeof infectious_window>>();
  for (const id of net.cases.keys()) windows.set(id, infectious_window(net, id));

  const stats = new Map<
    number,
    { sources: Set<number>; exposed: Set<number>; minutes: number; risks: number[]; first: number | null; last: number | null }
  >();

  for (const event of net.events) {
    if (!event.place_id || event.at === null) continue;
    for (const [source, target] of [
      [event.a, event.b],
      [event.b, event.a],
    ]) {
      const window = windows.get(source);
      if (!window || event.at < window.from || event.at > window.to) continue;
      const entry = stats.get(event.place_id) ?? { sources: new Set(), exposed: new Set(), minutes: 0, risks: [], first: null, last: null };
      entry.sources.add(source);
      entry.exposed.add(target);
      entry.minutes += event.duration_min;
      entry.risks.push(
        edge_risk(event, {
          disease: net.disease,
          place: net.places.get(event.place_id),
          target: net.persons.get(target),
        }),
      );
      entry.first = entry.first === null ? event.at : Math.min(entry.first, event.at);
      entry.last = entry.last === null ? event.at : Math.max(entry.last, event.at);
      stats.set(event.place_id, entry);
    }
  }

  return [...stats]
    .map(([place_id, entry]) => ({
      place_id,
      infectious_visitors: entry.sources.size,
      exposed_people: entry.exposed.size,
      exposure_minutes: entry.minutes,
      risk_score: entry.risks.reduce((sum, risk) => sum + risk, 0),
      first_at: entry.first,
      last_at: entry.last,
    }))
    .sort((x, y) => y.risk_score - x.risk_score);
}

export interface TreeNode {
  person_id: number;
  case_id: number;
  generation: number;
  infected_by: number | null;
  secondary: number;
}

export function transmission_tree(net: Network): { nodes: TreeNode[]; roots: number[]; superspreaders: number[]; r_effective: number | null; mean_secondary: number } {
  const by_person = new Map<number, TreeNode>();
  for (const [person_id, case_row] of net.cases) {
    by_person.set(person_id, {
      person_id,
      case_id: case_row.id,
      generation: 0,
      infected_by: case_row.infected_by_id && net.cases.has(case_row.infected_by_id) ? case_row.infected_by_id : null,
      secondary: 0,
    });
  }
  for (const node of by_person.values()) if (node.infected_by) by_person.get(node.infected_by)!.secondary += 1;

  const resolve = (node: TreeNode, seen: Set<number>): number => {
    if (!node.infected_by || seen.has(node.person_id)) return 0;
    seen.add(node.person_id);
    const parent = by_person.get(node.infected_by);
    return parent ? resolve(parent, seen) + 1 : 0;
  };
  for (const node of by_person.values()) node.generation = resolve(node, new Set());

  const nodes = [...by_person.values()];
  const roots = nodes.filter((node) => node.infected_by === null).map((node) => node.person_id);
  const mean_secondary = nodes.length ? nodes.reduce((sum, node) => sum + node.secondary, 0) / nodes.length : 0;
  const threshold = Math.max(4, Math.ceil(mean_secondary * 3));
  const superspreaders = nodes.filter((node) => node.secondary >= threshold).map((node) => node.person_id);

  const now = Date.now();
  const completed = nodes.filter((node) => {
    const window = infectious_window(net, node.person_id);
    return window !== null && window.to < now;
  });
  const r_effective = completed.length >= 3 ? completed.reduce((sum, node) => sum + node.secondary, 0) / completed.length : null;
  return { nodes, roots, superspreaders, r_effective, mean_secondary };
}

export function exposure_of(net: Network, person_id: number) {
  const risks: { source_id: number; risk: number; last_at: number | null }[] = [];
  for (const source_id of net.cases.keys()) {
    if (source_id === person_id) continue;
    const window = infectious_window(net, source_id);
    if (!window) continue;
    const events = (net.adjacency.get(person_id) ?? []).filter(
      (event) => other_person(event, person_id) === source_id && (event.at === null || (event.at >= window.from && event.at <= window.to)),
    );
    if (events.length === 0) continue;
    const combined = combine_risks(
      events.map((event) =>
        edge_risk(event, {
          disease: net.disease,
          place: event.place_id ? net.places.get(event.place_id) : undefined,
          target: net.persons.get(person_id),
        }),
      ),
    );
    const times = events.flatMap((event) => (event.at === null ? [] : [event.at]));
    risks.push({ source_id, risk: combined, last_at: times.length ? Math.max(...times) : null });
  }
  return { risks: risks.sort((x, y) => y.risk - x.risk), combined: combine_risks(risks.map((item) => item.risk)) };
}
