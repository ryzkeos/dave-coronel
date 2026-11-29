import { gunzipSync, gzipSync } from 'node:zlib';
import { MinHeap } from './min_heap.js';
import type { OsmFile } from './osm.js';

export const ROAD_CLASSES = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street', 'other'] as const;
const MAJOR = new Set([0, 1, 2, 3, 4]);

export interface RoadGraphData {
  nodes: [number, number][];
  edges: { a: number; b: number; length: number; cls: number; shape: [number, number][] }[];
}

const SPEEDS_KMH: Record<'walk' | 'drive', number> = { walk: 4.8, drive: 24 };

export function distance_m(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dlat = (b[0] - a[0]) * rad;
  const dlng = (b[1] - a[1]) * rad;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dlng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function class_index(highway: string): number {
  const base = highway.replace('_link', '');
  const index = ROAD_CLASSES.indexOf(base as (typeof ROAD_CLASSES)[number]);
  return index === -1 ? ROAD_CLASSES.length - 1 : index;
}

export function build_road_graph(file: OsmFile): RoadGraphData {
  const ways = file.elements.filter((element) => element.type === 'way' && element.tags?.highway && element.geometry && element.geometry.length > 1);
  const key_of = (lat: number, lon: number) => `${lat.toFixed(6)},${lon.toFixed(6)}`;
  const usage = new Map<string, number>();
  for (const way of ways) {
    const geometry = way.geometry as { lat: number; lon: number }[];
    geometry.forEach((point, index) => {
      const key = key_of(point.lat, point.lon);
      const ends = index === 0 || index === geometry.length - 1 ? 2 : 1;
      usage.set(key, (usage.get(key) ?? 0) + ends);
    });
  }
  const node_index = new Map<string, number>();
  const nodes: [number, number][] = [];
  const edges: RoadGraphData['edges'] = [];
  const node_for = (lat: number, lon: number) => {
    const key = key_of(lat, lon);
    let index = node_index.get(key);
    if (index === undefined) {
      index = nodes.length;
      nodes.push([Number(lat.toFixed(6)), Number(lon.toFixed(6))]);
      node_index.set(key, index);
    }
    return index;
  };
  for (const way of ways) {
    const geometry = way.geometry as { lat: number; lon: number }[];
    const cls = class_index(way.tags?.highway ?? '');
    let start = 0;
    for (let i = 1; i < geometry.length; i += 1) {
      const key = key_of(geometry[i].lat, geometry[i].lon);
      const is_cut = i === geometry.length - 1 || (usage.get(key) ?? 0) >= 2;
      if (!is_cut) continue;
      const slice = geometry.slice(start, i + 1);
      const shape = slice.map((p) => [Number(p.lat.toFixed(5)), Number(p.lon.toFixed(5))] as [number, number]);
      let length = 0;
      for (let k = 1; k < slice.length; k += 1) length += distance_m([slice[k - 1].lat, slice[k - 1].lon], [slice[k].lat, slice[k].lon]);
      const a = node_for(slice[0].lat, slice[0].lon);
      const b = node_for(slice[slice.length - 1].lat, slice[slice.length - 1].lon);
      if (a !== b && length > 0) edges.push({ a, b, length: Math.round(length * 10) / 10, cls, shape });
      start = i;
    }
  }
  return { nodes, edges };
}

export const pack_graph = (graph: RoadGraphData): Buffer => gzipSync(Buffer.from(JSON.stringify(graph)));
export const unpack_graph = (blob: Buffer): RoadGraphData => JSON.parse(gunzipSync(blob).toString('utf8')) as RoadGraphData;

export function graph_stats(graph: RoadGraphData): { km: number; segments: number } {
  return { km: Math.round((graph.edges.reduce((sum, edge) => sum + edge.length, 0) / 1000) * 10) / 10, segments: graph.edges.length };
}

export interface RouteResult {
  found: boolean;
  distance_m: number;
  minutes: number;
  path: [number, number][];
  snapped_from_m: number;
  snapped_to_m: number;
  edges: number[];
}

export class RoadNetwork {
  private adjacency: { to: number; edge: number }[][];
  private grid = new Map<string, number[]>();
  private readonly cell = 0.005;

  constructor(readonly data: RoadGraphData) {
    this.adjacency = data.nodes.map(() => []);
    data.edges.forEach((edge, index) => {
      this.adjacency[edge.a].push({ to: edge.b, edge: index });
      this.adjacency[edge.b].push({ to: edge.a, edge: index });
    });
    data.nodes.forEach((node, index) => {
      const key = this.cell_key(node[0], node[1]);
      const list = this.grid.get(key);
      if (list) list.push(index);
      else this.grid.set(key, [index]);
    });
  }

  private cell_key(lat: number, lng: number) {
    return `${Math.floor(lat / this.cell)}_${Math.floor(lng / this.cell)}`;
  }

  nearest(lat: number, lng: number): { index: number; meters: number } | null {
    if (this.data.nodes.length === 0) return null;
    const cx = Math.floor(lat / this.cell);
    const cy = Math.floor(lng / this.cell);
    let best = -1;
    let best_m = Infinity;
    for (let ring = 0; ring < 400; ring += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        for (let dy = -ring; dy <= ring; dy += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          for (const index of this.grid.get(`${cx + dx}_${cy + dy}`) ?? []) {
            const m = distance_m([lat, lng], this.data.nodes[index]);
            if (m < best_m) {
              best_m = m;
              best = index;
            }
          }
        }
      }
      if (best >= 0 && best_m < ring * this.cell * 100000 * 0.9) break;
    }
    return best >= 0 ? { index: best, meters: best_m } : null;
  }

  route(from: [number, number], to: [number, number], mode: 'walk' | 'drive'): RouteResult {
    return this.alternatives(from, to, mode, 1)[0] ?? { found: false, distance_m: 0, minutes: 0, path: [], snapped_from_m: 0, snapped_to_m: 0, edges: [] };
  }

  alternatives(from: [number, number], to: [number, number], mode: 'walk' | 'drive', count: number): RouteResult[] {
    const start = this.nearest(from[0], from[1]);
    const goal = this.nearest(to[0], to[1]);
    if (!start || !goal) return [];
    const penalty = new Map<number, number>();
    const found: RouteResult[] = [];
    for (let attempt = 0; attempt < count * 3 && found.length < count; attempt += 1) {
      const result = this.search(from, to, mode, start, goal, penalty);
      if (!result) break;
      const used = new Set(result.edges);
      const duplicate = found.some((item) => {
        const shared = item.edges.filter((edge) => used.has(edge)).length;
        return shared / Math.max(item.edges.length, used.size) > 0.85;
      });
      if (!duplicate) found.push(result);
      for (const edge of used) penalty.set(edge, (penalty.get(edge) ?? 1) * 1.8);
    }
    return found.sort((a, b) => a.minutes - b.minutes);
  }

  private search(
    from: [number, number],
    to: [number, number],
    mode: 'walk' | 'drive',
    start: { index: number; meters: number },
    goal: { index: number; meters: number },
    penalty: Map<number, number>,
  ): RouteResult | null {
    const blocked = (cls: number) => mode === 'walk' && cls <= 1;
    const cost = (index: number) => {
      const edge = this.data.edges[index];
      return (mode === 'drive' ? edge.length * (edge.cls <= 3 ? 0.8 : edge.cls === 4 ? 1 : 1.3) : edge.length) * (penalty.get(index) ?? 1);
    };
    const dist = new Map<number, number>([[start.index, 0]]);
    const prev = new Map<number, { node: number; edge: number }>();
    const heap = new MinHeap<number>();
    heap.push(start.index, 0);
    while (heap.size > 0) {
      const top = heap.pop();
      if (!top) break;
      const node = top.item;
      if (top.priority > (dist.get(node) ?? Infinity)) continue;
      if (node === goal.index) break;
      for (const link of this.adjacency[node]) {
        if (blocked(this.data.edges[link.edge].cls)) continue;
        const next = top.priority + cost(link.edge);
        if (next < (dist.get(link.to) ?? Infinity)) {
          dist.set(link.to, next);
          prev.set(link.to, { node, edge: link.edge });
          heap.push(link.to, next);
        }
      }
    }
    if (!dist.has(goal.index)) return null;
    const chain: { from: number; edge: number }[] = [];
    let cursor = goal.index;
    while (cursor !== start.index) {
      const step = prev.get(cursor);
      if (!step) return null;
      chain.push({ from: step.node, edge: step.edge });
      cursor = step.node;
    }
    chain.reverse();
    const path: [number, number][] = [from];
    let total = 0;
    for (const step of chain) {
      const edge = this.data.edges[step.edge];
      const shape = edge.a === step.from ? edge.shape : [...edge.shape].reverse();
      for (const point of shape) path.push(point);
      total += edge.length;
    }
    path.push(to);
    const extra = start.meters + goal.meters;
    const speed = SPEEDS_KMH[mode] * (1000 / 60);
    return {
      found: true,
      distance_m: Math.round(total + extra),
      minutes: Math.round(((total + extra) / speed) * 10) / 10,
      path,
      snapped_from_m: Math.round(start.meters),
      snapped_to_m: Math.round(goal.meters),
      edges: chain.map((step) => step.edge),
    };
  }

  display(level: 'major' | 'all'): { c: number; p: [number, number][] }[] {
    return this.data.edges.filter((edge) => level === 'all' || MAJOR.has(edge.cls)).map((edge) => ({ c: edge.cls, p: edge.shape }));
  }
}

const cache = new Map<number, RoadNetwork>();
export const cached_network = (area_id: number) => cache.get(area_id);
export const store_network = (area_id: number, network: RoadNetwork) => cache.set(area_id, network);
export const drop_network = (area_id: number) => cache.delete(area_id);
