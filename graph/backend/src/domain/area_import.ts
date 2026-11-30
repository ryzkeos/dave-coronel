import type Database from 'better-sqlite3';
import { barangay_for, parse_boundaries, parse_places, read_osm, type BoundaryShape, type ParsedPlace } from './osm.js';
import { build_road_graph, drop_network, graph_stats, pack_graph } from './roads.js';
import { write_audit_log } from '../utils/audit.js';

export class AreaImportError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface AreaFiles {
  places?: unknown;
  roads?: unknown;
  boundaries?: unknown;
}

export interface ParsedArea {
  places: ParsedPlace[];
  graph: ReturnType<typeof build_road_graph> | null;
  shapes: BoundaryShape[];
  has_places: boolean;
}

interface AreaRow {
  id: number;
  road_km: number;
  road_segments: number;
  barangays: string;
  boundary_shapes: string;
}

export function parse_area_files(body: AreaFiles): ParsedArea {
  if (!body.places && !body.roads && !body.boundaries) throw new AreaImportError('no_files', 'send at least one OSM file');
  let shapes: BoundaryShape[] = [];
  let places: ParsedPlace[] = [];
  let graph: ParsedArea['graph'] = null;
  try {
    if (body.boundaries) shapes = parse_boundaries(read_osm(body.boundaries, 'boundaries file'));
    if (body.places) places = parse_places(read_osm(body.places, 'places file'));
    if (body.roads) graph = build_road_graph(read_osm(body.roads, 'roads file'));
  } catch (error) {
    throw new AreaImportError('invalid_osm', (error as Error).message);
  }
  if (body.places && places.length === 0) throw new AreaImportError('no_places', 'no named places were found in the places file');
  if (body.roads && (!graph || graph.edges.length === 0)) throw new AreaImportError('no_roads', 'no roads with geometry were found. export roads with "out geom;"');
  return { places, graph, shapes, has_places: Boolean(body.places) };
}

export function store_area(
  db: Database.Database,
  input: { name: string; parsed: ParsedArea; make_active: boolean; actor_id: number | null },
) {
  const { places, graph, shapes } = input.parsed;
  const points: [number, number][] = [
    ...places.map((place) => [place.lat, place.lng] as [number, number]),
    ...(graph ? graph.nodes : []),
    ...shapes.map((shape) => shape.center),
  ];
  if (points.length === 0) throw new AreaImportError('empty_files', 'the files have no usable coordinates');
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  const bounds = [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)];
  const center = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];

  return db.transaction(() => {
    const existing = db.prepare('SELECT * FROM map_area WHERE name = ?').get(input.name) as AreaRow | undefined;
    const area_id = existing
      ? existing.id
      : Number(db.prepare('INSERT INTO map_area (name, center_lat, center_lng) VALUES (?, ?, ?)').run(input.name, center[0], center[1]).lastInsertRowid);

    let added = 0;
    let skipped = 0;
    const insert = db.prepare(
      `INSERT INTO place (name, type, address, barangay, lat, lng, capacity, is_indoor, ventilation, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const known = db.prepare(`SELECT 1 FROM place WHERE notes LIKE ?`);
    for (const place of places) {
      const tag = `osm:${area_id}:${place.osm_ref}`;
      if (known.get(`${tag}%`)) {
        skipped += 1;
        continue;
      }
      const barangay = (shapes.length ? barangay_for(shapes, place.lat, place.lng) : null) ?? (place.barangay_hint || input.name);
      insert.run(place.name, place.type, place.address, barangay.slice(0, 80), place.lat, place.lng, place.capacity, place.is_indoor ? 1 : 0, place.ventilation, tag);
      added += 1;
    }

    const barangays = shapes.length > 0 ? shapes.map((shape) => shape.name).sort() : (JSON.parse(existing?.barangays ?? '[]') as string[]);
    const shape_json =
      shapes.length > 0
        ? JSON.stringify(shapes.map((shape) => ({ name: shape.name, rings: shape.rings.map((ring) => ring.filter((_, i) => i % 3 === 0 || i === ring.length - 1).map((p) => [Number(p[0].toFixed(5)), Number(p[1].toFixed(5))])) })))
        : (existing?.boundary_shapes ?? '[]');

    let stats = { km: existing?.road_km ?? 0, segments: existing?.road_segments ?? 0 };
    if (graph) {
      stats = graph_stats(graph);
      db.prepare('INSERT INTO map_graph (area_id, data) VALUES (?, ?) ON CONFLICT(area_id) DO UPDATE SET data = excluded.data').run(area_id, pack_graph(graph));
      drop_network(area_id);
    }
    const place_total = (db.prepare(`SELECT COUNT(*) AS count FROM place WHERE notes LIKE ?`).get(`osm:${area_id}:%`) as { count: number }).count;
    db.prepare('UPDATE map_area SET center_lat = ?, center_lng = ?, bounds = ?, barangays = ?, boundary_shapes = ?, place_count = ?, road_km = ?, road_segments = ? WHERE id = ?').run(center[0], center[1], JSON.stringify(bounds), JSON.stringify(barangays), shape_json, place_total, stats.km, stats.segments, area_id);
    if (input.make_active) {
      db.prepare('UPDATE map_area SET is_active = 0').run();
      db.prepare('UPDATE map_area SET is_active = 1 WHERE id = ?').run(area_id);
    }
    write_audit_log(db, { actor_id: input.actor_id, action: 'map_area.import', target_type: 'map_area', target_id: area_id });
    return { area_id, added, skipped, barangays: barangays.length, roads: stats };
  })();
}
