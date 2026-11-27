import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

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
}

const COLORS: Record<MapMarker['tone'], string> = {
  high: '#ff6b61',
  medium: '#e0a526',
  low: '#4cc38a',
  neutral: '#7a8cff',
  closed: '#8c8c98',
};

const CENTER: [number, number] = [14.7, 120.98];

export function LeafletMap({ markers, selected = null, on_select, height = '26rem', label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map_ref = useRef<L.Map | null>(null);
  const layer_ref = useRef<L.LayerGroup | null>(null);
  const select_ref = useRef(on_select);
  select_ref.current = on_select;

  useEffect(() => {
    if (!box.current || map_ref.current) return;
    const map = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(CENTER, 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    layer_ref.current = L.layerGroup().addTo(map);
    map_ref.current = map;
    return () => {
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
    if (points.length > 0) map.fitBounds(L.latLngBounds(points).pad(0.15), { maxZoom: 15 });
  }, [markers, selected]);

  return <div ref={box} className="map_box" style={{ height }} role="region" aria-label={label} />;
}
