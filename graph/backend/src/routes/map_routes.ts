import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { require_admin } from '../auth/middleware.js';
import { barangay_for, parse_boundaries, parse_places, read_osm, type BoundaryShape } from '../domain/osm.js';
import { hotspots } from '../domain/analysis.js';
import { build_network } from '../domain/network.js';
import { build_road_graph, cached_network, drop_network, graph_stats, pack_graph, RoadNetwork, store_network, unpack_graph } from '../domain/roads.js';
import { bad_request, not_found } from '../utils/app_error.js';
import { write_audit_log } from '../utils/audit.js';
import { parse_id } from '../utils/validate.js';

export const map_router = Router();
export const map_admin_router = Router();

interface AreaRow {
  id: number;
  name: string;
  center_lat: number;
  center_lng: number;
  bounds: string;
  barangays: string;
  boundary_shapes: string;
  place_count: number;
  road_km: number;
  road_segments: number;
  is_active: number;
  created_at: string;
}

const summary = (row: AreaRow) => ({
  id: row.id,
  name: row.name,
  center: [row.center_lat, row.center_lng] as [number, number],
  bounds: JSON.parse(row.bounds) as number[],
  barangays: JSON.parse(row.barangays) as string[],
  place_count: row.place_count,
  road_km: row.road_km,
  road_segments: row.road_segments,
  is_active: Boolean(row.is_active),
  has_roads: row.road_segments > 0,
  created_at: row.created_at,
});

export function active_area(): AreaRow | undefined {
  return db.prepare('SELECT * FROM map_area WHERE is_active = 1').get() as AreaRow | undefined;
}

export function area_summaries() {
  return (db.prepare('SELECT * FROM map_area ORDER BY name').all() as AreaRow[]).map(summary);
}

export function active_road_network(): RoadNetwork | null {
  const area = active_area();
  return area ? network_for(area.id) : null;
}

function network_for(area_id: number): RoadNetwork | null {
  const hit = cached_network(area_id);
  if (hit) return hit;
  const row = db.prepare('SELECT data FROM map_graph WHERE area_id = ?').get(area_id) as { data: Buffer } | undefined;
  if (!row) return null;
  const network = new RoadNetwork(unpack_graph(row.data));
  store_network(area_id, network);
  return network;
}

map_router.get('/areas', ((_req, res) => {
  res.json({ items: area_summaries() });
}) as RequestHandler);

map_router.get('/roads', ((req, res) => {
  const area = active_area();
  if (!area) throw not_found('no active map area');
  const network = network_for(area.id);
  if (!network) throw not_found('this area has no road data');
  const level = req.query.level === 'all' ? 'all' : 'major';
  res.json({ area_id: area.id, level, segments: network.display(level) });
}) as RequestHandler);

map_router.get('/boundaries', ((_req, res) => {
  const area = active_area();
  res.json({ shapes: area ? (JSON.parse(area.boundary_shapes) as unknown[]) : [] });
}) as RequestHandler);

const place_point = (id: unknown): [number, number] => {
  const row = db.prepare('SELECT lat, lng FROM place WHERE id = ?').get(parse_id(id)) as { lat: number; lng: number } | undefined;
  if (!row) throw not_found('place not found');
  return [row.lat, row.lng];
};

const point_from = (query: Record<string, unknown>, prefix: 'from' | 'to'): [number, number] => {
  if (query[`${prefix}_place`] !== undefined) return place_point(query[`${prefix}_place`]);
  const lat = Number(query[`${prefix}_lat`]);
  const lng = Number(query[`${prefix}_lng`]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw bad_request('invalid_point', `${prefix} point is missing`);
  return [lat, lng];
};

const near_path = (path: [number, number][], point: [number, number], limit_m: number): boolean => {
  const k = Math.cos((point[0] * Math.PI) / 180);
  const to_xy = (p: [number, number]) => [(p[1] - point[1]) * 111320 * k, (p[0] - point[0]) * 110540];
  for (let i = 0; i < path.length - 1; i += 1) {
    const [ax, ay] = to_xy(path[i]);
    const [bx, by] = to_xy(path[i + 1]);
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
    if (Math.hypot(ax + t * dx, ay + t * dy) <= limit_m) return true;
  }
  return false;
};

map_router.get('/route', ((req, res) => {
  const area = active_area();
  if (!area) throw not_found('no active map area');
  const network = network_for(area.id);
  if (!network) throw not_found('this area has no road data');
  const mode = req.query.mode === 'drive' ? 'drive' : 'walk';
  const count = Math.min(4, Math.max(1, Number(req.query.count) || 3));
  const options = network.alternatives(point_from(req.query, 'from'), point_from(req.query, 'to'), mode, count);
  const disease_id = Number(req.query.disease_id);
  const spots = Number.isInteger(disease_id) && disease_id > 0 ? hotspots(build_network(db, disease_id)) : [];
  const spot_places = spots.length
    ? (db.prepare(`SELECT id, name, lat, lng FROM place WHERE id IN (${spots.map(() => '?').join(',')})`).all(...spots.map((spot) => spot.place_id)) as { id: number; name: string; lat: number; lng: number }[])
    : [];
  const routes = options.map((item, index) => {
    const passes = spot_places
      .filter((place) => near_path(item.path, [place.lat, place.lng], 120))
      .map((place) => ({ place_id: place.id, name: place.name, infectious_visitors: spots.find((spot) => spot.place_id === place.id)?.infectious_visitors ?? 0 }));
    return {
      id: index + 1,
      found: item.found,
      distance_m: item.distance_m,
      minutes: item.minutes,
      path: item.path,
      passes,
      exposure: passes.reduce((sum, place) => sum + place.infectious_visitors, 0),
    };
  });
  const first = routes[0];
  res.json({ mode, found: routes.length > 0, routes, distance_m: first?.distance_m ?? 0, minutes: first?.minutes ?? 0, path: first?.path ?? [] });
}) as RequestHandler);

const import_schema = z.object({
  name: z.string().trim().min(2).max(80),
  places: z.unknown().optional(),
  roads: z.unknown().optional(),
  boundaries: z.unknown().optional(),
  make_active: z.boolean().default(true),
});

map_admin_router.use(require_admin);

map_admin_router.post('/import', ((req, res) => {
  const body = import_schema.parse(req.body);
  if (!body.places && !body.roads && !body.boundaries) throw bad_request('no_files', 'send at least one OSM file');

  let shapes: BoundaryShape[] = [];
  try {
    if (body.boundaries) shapes = parse_boundaries(read_osm(body.boundaries, 'boundaries file'));
  } catch (error) {
    throw bad_request('invalid_osm', (error as Error).message);
  }
  let places: ReturnType<typeof parse_places> = [];
  let graph: ReturnType<typeof build_road_graph> | null = null;
  try {
    if (body.places) places = parse_places(read_osm(body.places, 'places file'));
    if (body.roads) graph = build_road_graph(read_osm(body.roads, 'roads file'));
  } catch (error) {
    throw bad_request('invalid_osm', (error as Error).message);
  }
  if (body.places && places.length === 0) throw bad_request('no_places', 'no named places were found in the places file');
  if (body.roads && (!graph || graph.edges.length === 0)) throw bad_request('no_roads', 'no roads with geometry were found. export roads with "out geom;"');

  const points: [number, number][] = [
    ...places.map((place) => [place.lat, place.lng] as [number, number]),
    ...(graph ? graph.nodes : []),
    ...shapes.map((shape) => shape.center),
  ];
  if (points.length === 0) throw bad_request('empty_files', 'the files have no usable coordinates');
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  const bounds = [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)];
  const center = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];

  const result = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM map_area WHERE name = ?').get(body.name) as AreaRow | undefined;
    let area_id: number;
    if (existing) {
      area_id = existing.id;
    } else {
      area_id = Number(db.prepare('INSERT INTO map_area (name, center_lat, center_lng) VALUES (?, ?, ?)').run(body.name, center[0], center[1]).lastInsertRowid);
    }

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
      const barangay = (shapes.length ? barangay_for(shapes, place.lat, place.lng) : null) ?? (place.barangay_hint || body.name);
      insert.run(place.name, place.type, place.address, barangay.slice(0, 80), place.lat, place.lng, place.capacity, place.is_indoor ? 1 : 0, place.ventilation, tag);
      added += 1;
    }

    const barangays = shapes.length > 0 ? shapes.map((shape) => shape.name).sort() : (JSON.parse(existing?.barangays ?? '[]') as string[]);
    const shape_json = shapes.length > 0 ? JSON.stringify(shapes.map((shape) => ({ name: shape.name, rings: shape.rings.map((ring) => ring.filter((_, i) => i % 3 === 0 || i === ring.length - 1).map((p) => [Number(p[0].toFixed(5)), Number(p[1].toFixed(5))])) }))) : (existing?.boundary_shapes ?? '[]');

    let stats = { km: existing?.road_km ?? 0, segments: existing?.road_segments ?? 0 };
    if (graph) {
      stats = graph_stats(graph);
      db.prepare('INSERT INTO map_graph (area_id, data) VALUES (?, ?) ON CONFLICT(area_id) DO UPDATE SET data = excluded.data').run(area_id, pack_graph(graph));
      drop_network(area_id);
    }
    const place_total = (db.prepare(`SELECT COUNT(*) AS count FROM place WHERE notes LIKE ?`).get(`osm:${area_id}:%`) as { count: number }).count;
    db.prepare('UPDATE map_area SET center_lat = ?, center_lng = ?, bounds = ?, barangays = ?, boundary_shapes = ?, place_count = ?, road_km = ?, road_segments = ? WHERE id = ?').run(center[0], center[1], JSON.stringify(bounds), JSON.stringify(barangays), shape_json, place_total, stats.km, stats.segments, area_id);
    if (body.make_active) {
      db.prepare('UPDATE map_area SET is_active = 0').run();
      db.prepare('UPDATE map_area SET is_active = 1 WHERE id = ?').run(area_id);
    }
    write_audit_log(db, { actor_id: req.user?.id ?? null, action: 'map_area.import', target_type: 'map_area', target_id: area_id });
    return { area_id, added, skipped, barangays: barangays.length, roads: stats };
  })();

  const row = db.prepare('SELECT * FROM map_area WHERE id = ?').get(result.area_id) as AreaRow;
  res.status(201).json({ ...result, places_read: places.length, area: summary(row) });
}) as RequestHandler);

map_admin_router.patch('/areas/:id/activate', ((req, res) => {
  const id = parse_id(req.params.id);
  const row = db.prepare('SELECT * FROM map_area WHERE id = ?').get(id) as AreaRow | undefined;
  if (!row) throw not_found('area not found');
  db.transaction(() => {
    db.prepare('UPDATE map_area SET is_active = 0').run();
    db.prepare('UPDATE map_area SET is_active = 1 WHERE id = ?').run(id);
    write_audit_log(db, { actor_id: req.user?.id ?? null, action: 'map_area.update', target_type: 'map_area', target_id: id });
  })();
  res.json({ area: summary({ ...row, is_active: 1 }) });
}) as RequestHandler);

map_admin_router.delete('/areas/:id', ((req, res) => {
  const id = parse_id(req.params.id);
  const row = db.prepare('SELECT * FROM map_area WHERE id = ?').get(id) as AreaRow | undefined;
  if (!row) throw not_found('area not found');
  const remove_places = req.query.remove_places === 'true';
  let removed = 0;
  let kept = 0;
  db.transaction(() => {
    if (remove_places) {
      const rows = db.prepare(`SELECT id FROM place WHERE notes LIKE ?`).all(`osm:${id}:%`) as { id: number }[];
      for (const place of rows) {
        const used = db.prepare('SELECT 1 FROM visit WHERE place_id = ? LIMIT 1').get(place.id) ?? db.prepare('SELECT 1 FROM person WHERE workplace_id = ? LIMIT 1').get(place.id);
        if (used) {
          kept += 1;
        } else {
          db.prepare('DELETE FROM place WHERE id = ?').run(place.id);
          removed += 1;
        }
      }
    }
    db.prepare('DELETE FROM map_area WHERE id = ?').run(id);
    write_audit_log(db, { actor_id: req.user?.id ?? null, action: 'map_area.delete', target_type: 'map_area', target_id: id });
  })();
  drop_network(id);
  res.json({ ok: true, removed_places: removed, kept_places: kept });
}) as RequestHandler);
