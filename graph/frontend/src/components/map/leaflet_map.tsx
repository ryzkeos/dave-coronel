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
  kind?: 'place' | 'case' | 'suspect';
}

export interface MapLink {
  from: [number, number];
  to: [number, number];
  tone: MapMarker['tone'];
}

export interface MapRoute {
  id: number;
  path: [number, number][];
  selected: boolean;
}

export interface MapMe {
  lat: number;
  lng: number;
  accuracy: number;
}

export interface MapPin {
  lat: number;
  lng: number;
  label: string;
}

interface Props {
  markers: MapMarker[];
  selected?: number | null;
  on_select?: (id: number) => void;
  height?: string;
  label: string;
  roads?: RoadSegment[];
  routes?: MapRoute[];
  on_route_select?: (id: number) => void;
  links?: MapLink[];
  pins?: MapPin[];
  me?: MapMe | null;
  on_map_click?: (lat: number, lng: number) => void;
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

export function LeafletMap({ markers, selected = null, on_select, height = '26rem', label, roads = [], routes = [], on_route_select, links = [], pins = [], me = null, on_map_click, fit = true }: Props) {
  const { meta } = use_meta();
  const center = meta?.area?.center ?? CENTER;
  const box = useRef<HTMLDivElement>(null);
  const map_ref = useRef<L.Map | null>(null);
  const layer_ref = useRef<L.LayerGroup | null>(null);
  const road_ref = useRef<L.LayerGroup | null>(null);
  const road_renderer = useRef<L.Canvas | null>(null);
  const route_ref = useRef<L.LayerGroup | null>(null);
  const link_ref = useRef<L.LayerGroup | null>(null);
  const pin_ref = useRef<L.LayerGroup | null>(null);
  const me_ref = useRef<L.LayerGroup | null>(null);
  const me_seen = useRef(false);
  const click_ref = useRef(on_map_click);
  click_ref.current = on_map_click;
  const route_select_ref = useRef(on_route_select);
  route_select_ref.current = on_route_select;
  const select_ref = useRef(on_select);
  select_ref.current = on_select;

  useEffect(() => {
    if (!box.current || map_ref.current) return;
    const map = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(center, 13);
    map.createPane('roads').style.zIndex = '350';
    road_renderer.current = L.canvas({ pane: 'roads' });
    map.createPane('route').style.zIndex = '450';
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    road_ref.current = L.layerGroup().addTo(map);
    link_ref.current = L.layerGroup().addTo(map);
    route_ref.current = L.layerGroup().addTo(map);
    pin_ref.current = L.layerGroup().addTo(map);
    me_ref.current = L.layerGroup().addTo(map);
    map.on('click', (event: L.LeafletMouseEvent) => click_ref.current?.(event.latlng.lat, event.latlng.lng));
    layer_ref.current = L.layerGroup().addTo(map);
    map_ref.current = map;
    return () => {
      road_ref.current?.clearLayers();
      route_ref.current?.clearLayers();
      link_ref.current?.clearLayers();
      pin_ref.current?.clearLayers();
      me_ref.current?.clearLayers();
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
      const is_case = marker.kind === 'case';
      const is_suspect = marker.kind === 'suspect';
      const circle = L.circleMarker([marker.lat, marker.lng], {
        radius: (marker.radius ?? (is_case ? 10 : is_suspect ? 7 : 9)) + (is_selected ? 4 : 0),
        color: is_selected || is_case ? '#ffffff' : color,
        weight: is_selected ? 3 : is_suspect ? 3 : 2,
        fillColor: color,
        fillOpacity: is_case ? 1 : is_suspect ? 0.25 : 0.55,
        dashArray: marker.tone === 'closed' ? '3 3' : undefined,
      });
      circle.bindTooltip(`${marker.label}${marker.detail ? `, ${marker.detail}` : ''}`);
      circle.on('click', () => select_ref.current?.(marker.id));
      circle.addTo(layer);
      points.push([marker.lat, marker.lng]);
    }
    if (points.length > 0 && fit) map.fitBounds(L.latLngBounds(points).pad(0.15), { maxZoom: 15, animate: false });
    else if (points.length === 0 && fit) map.setView(center, 13);
  }, [markers, selected, fit, center]);

  useEffect(() => {
    const layer = road_ref.current;
    if (!layer) return;
    layer.clearLayers();
    for (const segment of roads) {
      L.polyline(segment.p, { pane: 'roads', renderer: road_renderer.current ?? undefined, color: segment.c <= 1 ? '#e0a526' : segment.c <= 4 ? '#9aa0b4' : '#6b7186', weight: segment.c <= 1 ? 4 : segment.c <= 3 ? 3 : segment.c <= 4 ? 2.4 : 1.4, opacity: 0.75, interactive: false }).addTo(layer);
    }
  }, [roads]);

  useEffect(() => {
    const layer = link_ref.current;
    if (!layer) return;
    layer.clearLayers();
    for (const link of links) {
      L.polyline([link.from, link.to], { color: COLORS[link.tone], weight: 1.5, opacity: 0.7, dashArray: '4 5', interactive: false }).addTo(layer);
    }
  }, [links]);

  useEffect(() => {
    const layer = me_ref.current;
    const map = map_ref.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!me) {
      me_seen.current = false;
      return;
    }
    L.circle([me.lat, me.lng], { pane: 'route', radius: Math.max(me.accuracy, 5), color: '#4f6bff', weight: 1, fillColor: '#4f6bff', fillOpacity: 0.12, interactive: false }).addTo(layer);
    L.circleMarker([me.lat, me.lng], { pane: 'route', radius: 7, color: '#ffffff', weight: 3, fillColor: '#4f6bff', fillOpacity: 1, interactive: false }).addTo(layer);
    if (!me_seen.current) {
      me_seen.current = true;
      map.setView([me.lat, me.lng], Math.max(map.getZoom(), 16), { animate: false });
    }
  }, [me]);

  useEffect(() => {
    const layer = pin_ref.current;
    if (!layer) return;
    layer.clearLayers();
    pins.forEach((pin, index) => {
      const marker = L.marker([pin.lat, pin.lng], {
        pane: 'route',
        icon: L.divIcon({ className: 'route_pin', html: `<span>${index === 0 ? 'A' : 'B'}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
        interactive: false,
      });
      marker.addTo(layer);
    });
  }, [pins]);

  useEffect(() => {
    const layer = route_ref.current;
    const map = map_ref.current;
    if (!layer || !map) return;
    layer.clearLayers();
    const ordered = [...routes].sort((a, b) => Number(a.selected) - Number(b.selected));
    for (const item of ordered) {
      if (item.path.length < 2) continue;
      if (item.selected) L.polyline(item.path, { pane: 'route', color: '#ffffff', weight: 10, opacity: 0.9, interactive: false }).addTo(layer);
      const line = L.polyline(item.path, {
        pane: 'route',
        color: item.selected ? '#4f6bff' : '#8a94b8',
        weight: item.selected ? 5 : 4,
        opacity: item.selected ? 1 : 0.85,
        dashArray: item.selected ? undefined : '8 6',
      }).addTo(layer);
      line.on('click', (event: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(event);
        route_select_ref.current?.(item.id);
      });
    }
  }, [routes]);

  const route_signature = routes.map((item) => `${item.id}:${item.path.length}`).join('|');
  useEffect(() => {
    const map = map_ref.current;
    if (!map || routes.length === 0) return;
    const bounds: L.LatLngTuple[] = routes.flatMap((item) => item.path);
    if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds).pad(0.2), { maxZoom: 17, animate: false });
  }, [route_signature]);

  return <div ref={box} className="map_box" style={{ height }} role="region" aria-label={label} />;
}
