import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { RoadSegment } from '../../api/types';
import { use_meta } from '../../state/meta';

export interface MapMarker {
  id: number;
  lat: number;
  lng: number;
  label: string;
  tone: 'high' | 'medium' | 'low' | 'neutral' | 'closed';
  radius?: number;
  detail?: string;
}

interface Props {
  markers: MapMarker[];
  selected?: number | null;
  on_select?: (id: number) => void;
  height?: string;
  label: string;
  roads?: RoadSegment[];
  route?: [number, number][];
  fit?: boolean;
}

const COLORS: Record<MapMarker['tone'], string> = {
  high: '#ff6b61',
  medium: '#e0a526',
  low: '#4cc38a',
  neutral: '#7a8cff',
  closed: '#8c8c98',
};

const CENTER: [number, number] = [14.7, 120.98];

export function LeafletMap({ markers, selected = null, on_select, height = '26rem', label, roads = [], route = [], fit = true }: Props) {
  const { meta } = use_meta();
  const center = meta?.area?.center ?? CENTER;
  const box = useRef<HTMLDivElement>(null);
  const map_ref = useRef<L.Map | null>(null);
  const layer_ref = useRef<L.LayerGroup | null>(null);
  const road_ref = useRef<L.LayerGroup | null>(null);
  const route_ref = useRef<L.LayerGroup | null>(null);
  const select_ref = useRef(on_select);
  select_ref.current = on_select;

  useEffect(() => {
    if (!box.current || map_ref.current) return;
    const map = L.map(box.current, { zoomControl: true, attributionControl: true, preferCanvas: true }).setView(center, 13);
    map.createPane('roads').style.zIndex = '350';
    map.createPane('route').style.zIndex = '450';
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    road_ref.current = L.layerGroup().addTo(map);
    route_ref.current = L.layerGroup().addTo(map);
    layer_ref.current = L.layerGroup().addTo(map);
    map_ref.current = map;
    return () => {
      road_ref.current?.clearLayers();
      route_ref.current?.clearLayers();
      layer_ref.current?.clearLayers();
      map.off();
      map.remove();
      map_ref.current = null;
    };
  }, []);

  useEffect(() => {
    const map = map_ref.current;
    const layer = layer_ref.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const points: L.LatLngTuple[] = [];
    for (const marker of markers) {
      const color = COLORS[marker.tone];
      const is_selected = marker.id === selected;
      const circle = L.circleMarker([marker.lat, marker.lng], {
        radius: (marker.radius ?? 9) + (is_selected ? 4 : 0),
        color: is_selected ? '#ffffff' : color,
        weight: is_selected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.55,
        dashArray: marker.tone === 'closed' ? '3 3' : undefined,
      });
      circle.bindTooltip(`${marker.label}${marker.detail ? `, ${marker.detail}` : ''}`);
      circle.on('click', () => select_ref.current?.(marker.id));
      circle.addTo(layer);
      points.push([marker.lat, marker.lng]);
    }
    if (points.length > 0 && fit) map.fitBounds(L.latLngBounds(points).pad(0.15), { maxZoom: 15 });
    else if (points.length === 0 && fit) map.setView(center, 13);
  }, [markers, selected, fit, center]);

  useEffect(() => {
    const layer = road_ref.current;
    if (!layer) return;
    layer.clearLayers();
    for (const segment of roads) {
      L.polyline(segment.p, { pane: 'roads', color: segment.c <= 1 ? '#e0a526' : segment.c <= 4 ? '#9aa0b4' : '#6b7186', weight: segment.c <= 1 ? 4 : segment.c <= 3 ? 3 : segment.c <= 4 ? 2.4 : 1.4, opacity: 0.75, interactive: false }).addTo(layer);
    }
  }, [roads]);

  useEffect(() => {
    const layer = route_ref.current;
    const map = map_ref.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (route.length < 2) return;
    L.polyline(route, { pane: 'route', color: '#ffffff', weight: 9, opacity: 0.9, interactive: false }).addTo(layer);
    const line = L.polyline(route, { pane: 'route', color: '#4f6bff', weight: 5, opacity: 1, interactive: false }).addTo(layer);
    map.fitBounds(line.getBounds().pad(0.2), { maxZoom: 17 });
  }, [route]);

  return <div ref={box} className="map_box" style={{ height }} role="region" aria-label={label} />;
}
