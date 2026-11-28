import type { PLACE_TYPES } from './constants.js';

type PlaceType = (typeof PLACE_TYPES)[number];

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  nodes?: number[];
  geometry?: { lat: number; lon: number }[];
  members?: { type: string; role: string; geometry?: { lat: number; lon: number }[] }[];
}

export interface OsmFile {
  elements: OsmElement[];
}

export interface ParsedPlace {
  osm_ref: string;
  name: string;
  type: PlaceType;
  address: string;
  lat: number;
  lng: number;
  is_indoor: boolean;
  ventilation: 'poor' | 'fair' | 'good';
  capacity: number | null;
  barangay_hint: string;
}

export interface BoundaryShape {
  name: string;
  rings: [number, number][][];
  center: [number, number];
}

export function read_osm(value: unknown, label: string): OsmFile {
  if (!value || typeof value !== 'object' || !Array.isArray((value as OsmFile).elements)) {
    throw new Error(`${label} is not an OSM JSON file (no elements list)`);
  }
  return value as OsmFile;
}

function point_of(element: OsmElement): [number, number] | null {
  if (typeof element.lat === 'number' && typeof element.lon === 'number') return [element.lat, element.lon];
  if (element.center) return [element.center.lat, element.center.lon];
  if (element.geometry && element.geometry.length > 0) {
    const g = element.geometry;
    return [g.reduce((sum, item) => sum + item.lat, 0) / g.length, g.reduce((sum, item) => sum + item.lon, 0) / g.length];
  }
  return null;
}

function classify(tags: Record<string, string>): { type: PlaceType; indoor: boolean; ventilation: 'poor' | 'fair' | 'good' } | null {
  const amenity = tags.amenity ?? '';
  const leisure = tags.leisure ?? '';
  if (['school', 'university', 'college', 'kindergarten'].includes(amenity)) return { type: 'school', indoor: true, ventilation: 'fair' };
  if (amenity === 'hospital') return { type: 'hospital', indoor: true, ventilation: 'fair' };
  if (['clinic', 'doctors', 'health_post'].includes(amenity) || tags.healthcare === 'clinic') return { type: 'clinic', indoor: true, ventilation: 'fair' };
  if (amenity === 'marketplace') return { type: 'market', indoor: tags.covered === 'yes', ventilation: 'fair' };
  if (amenity === 'place_of_worship') return { type: 'church', indoor: true, ventilation: 'fair' };
  if (amenity === 'bus_station' || tags.public_transport === 'station' || tags.railway === 'station') return { type: 'transport', indoor: false, ventilation: 'good' };
  if (amenity === 'townhall' || tags.office === 'government') return { type: tags.name?.toLowerCase().includes('barangay') ? 'barangay_hall' : 'government', indoor: true, ventilation: 'fair' };
  if (tags.shop === 'mall') return { type: 'mall', indoor: true, ventilation: 'good' };
  if (['restaurant', 'fast_food', 'cafe', 'food_court'].includes(amenity)) return { type: 'restaurant', indoor: true, ventilation: 'fair' };
  if (leisure === 'park' || leisure === 'playground') return { type: 'park', indoor: false, ventilation: 'good' };
  if (leisure === 'fitness_centre' || leisure === 'sports_centre') return { type: 'gym', indoor: true, ventilation: 'fair' };
  if (tags.landuse === 'industrial' || tags.industrial || tags.man_made === 'works') return { type: 'workplace', indoor: true, ventilation: 'fair' };
  if (tags.office) return { type: 'workplace', indoor: true, ventilation: 'fair' };
  return null;
}

export function parse_places(file: OsmFile): ParsedPlace[] {
  const seen = new Set<string>();
  const result: ParsedPlace[] = [];
  for (const element of file.elements) {
    const tags = element.tags;
    if (!tags) continue;
    const name = (tags.name ?? tags['name:en'] ?? '').trim();
    if (!name) continue;
    const kind = classify(tags);
    const point = point_of(element);
    if (!kind || !point) continue;
    const osm_ref = `${element.type}/${element.id}`;
    if (seen.has(osm_ref)) continue;
    seen.add(osm_ref);
    const capacity = Number(tags.capacity);
    const address = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
    result.push({
      osm_ref,
      name: name.slice(0, 120),
      type: kind.type,
      address: address.slice(0, 160),
      lat: point[0],
      lng: point[1],
      is_indoor: kind.indoor,
      ventilation: kind.ventilation,
      capacity: Number.isInteger(capacity) && capacity > 0 ? capacity : null,
      barangay_hint: (tags['addr:suburb'] ?? tags['addr:barangay'] ?? tags['is_in:suburb'] ?? '').trim(),
    });
  }
  return result;
}

function join_rings(ways: [number, number][][]): [number, number][][] {
  const rings: [number, number][][] = [];
  const pool = ways.filter((way) => way.length > 1).map((way) => [...way]);
  const same = (a: [number, number], b: [number, number]) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
  while (pool.length > 0) {
    let ring = pool.pop() as [number, number][];
    let progressed = true;
    while (progressed && !same(ring[0], ring[ring.length - 1])) {
      progressed = false;
      for (let i = 0; i < pool.length; i += 1) {
        const way = pool[i];
        const head = ring[ring.length - 1];
        if (same(head, way[0])) ring = ring.concat(way.slice(1));
        else if (same(head, way[way.length - 1])) ring = ring.concat([...way].reverse().slice(1));
        else if (same(ring[0], way[way.length - 1])) ring = way.slice(0, -1).concat(ring);
        else if (same(ring[0], way[0])) ring = [...way].reverse().slice(0, -1).concat(ring);
        else continue;
        pool.splice(i, 1);
        progressed = true;
        break;
      }
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}

export function parse_boundaries(file: OsmFile): BoundaryShape[] {
  const shapes: BoundaryShape[] = [];
  for (const element of file.elements) {
    const tags = element.tags ?? {};
    const name = (tags.name ?? '').trim();
    if (!name) continue;
    let rings: [number, number][][] = [];
    if (element.type === 'relation' && element.members) {
      const outer = element.members.filter((member) => member.type === 'way' && member.role !== 'inner' && member.geometry).map((member) => (member.geometry as { lat: number; lon: number }[]).map((p) => [p.lat, p.lon] as [number, number]));
      rings = join_rings(outer);
    } else if (element.type === 'way' && element.geometry) {
      rings = join_rings([element.geometry.map((p) => [p.lat, p.lon] as [number, number])]);
    }
    const center = point_of(element) ?? (rings[0] ? [rings[0].reduce((s, p) => s + p[0], 0) / rings[0].length, rings[0].reduce((s, p) => s + p[1], 0) / rings[0].length] as [number, number] : null);
    if (!center) continue;
    if (rings.length > 0) {
      const flat = rings.flat();
      shapes.push({ name: name.slice(0, 80), rings, center: [flat.reduce((s, p) => s + p[0], 0) / flat.length, flat.reduce((s, p) => s + p[1], 0) / flat.length] });
    } else {
      shapes.push({ name: name.slice(0, 80), rings: [], center });
    }
  }
  const unique = new Map<string, BoundaryShape>();
  for (const shape of shapes) unique.set(shape.name.toLowerCase(), shape);
  return [...unique.values()];
}

function inside(ring: [number, number][], lat: number, lng: number): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export function barangay_for(shapes: BoundaryShape[], lat: number, lng: number): string | null {
  for (const shape of shapes) if (shape.rings.some((ring) => inside(ring, lat, lng))) return shape.name;
  let best: string | null = null;
  let best_distance = Infinity;
  for (const shape of shapes) {
    const d = (shape.center[0] - lat) ** 2 + (shape.center[1] - lng) ** 2;
    if (d < best_distance) {
      best_distance = d;
      best = shape.name;
    }
  }
  return best;
}
