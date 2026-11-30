import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import { AreaImportError, parse_area_files, store_area } from '../domain/area_import.js';
import type { PLACE_TYPES } from '../domain/constants.js';

export const OSM_DIR = process.env.OSM_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'osm');

export interface AreaPlace {
  id: number;
  name: string;
  type: (typeof PLACE_TYPES)[number];
  barangay: string;
  lat: number;
  lng: number;
}

function read_json(name: string): unknown {
  const path = join(OSM_DIR, name);
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`${name} in ${OSM_DIR} is not valid JSON`);
  }
}

export function load_area(db: Database.Database): { name: string; places: AreaPlace[]; barangays: string[] } {
  const places_json = read_json('places.json');
  const roads_json = read_json('roads.json');
  const boundaries_json = read_json('boundaries.json');
  if (!places_json) {
    throw new Error(`places.json was not found in ${OSM_DIR}. put your OSM exports there (places.json, roads.json, boundaries.json). see backend/osm/README.md for the overpass queries.`);
  }
  const name = process.env.OSM_AREA_NAME || 'OSM Area';
  try {
    const parsed = parse_area_files({ places: places_json, roads: roads_json, boundaries: boundaries_json });
    const result = store_area(db, { name, parsed, make_active: true, actor_id: null });
    const places = db
      .prepare(`SELECT id, name, type, barangay, lat, lng FROM place WHERE notes LIKE ? ORDER BY id`)
      .all(`osm:${result.area_id}:%`) as AreaPlace[];
    const barangays = [...new Set(places.map((place) => place.barangay))].sort();
    return { name, places, barangays };
  } catch (error) {
    if (error instanceof AreaImportError) throw new Error(`${error.message} (${error.code})`);
    throw error;
  }
}
