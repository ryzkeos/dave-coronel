import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { IconButton } from '../ui/button';
import { Row } from '../ui/row';

export interface GraphNode {
  id: number;
  label: string;
  status: string;
  size: number;
  ring?: boolean;
  fixed_label?: boolean;
}

export interface GraphEdge {
  a: number;
  b: number;
  risk: number;
}

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected?: number | null;
  focus?: number | null;
  path?: number[];
  on_select?: (id: number | null) => void;
  height?: string;
  label: string;
}

const SIZE = 1000;

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function layout_graph(nodes: GraphNode[], edges: GraphEdge[]): Map<number, { x: number; y: number }> {
  const n = nodes.length;
  const index = new Map(nodes.map((node, i) => [node.id, i]));
  const rand = mulberry(7 + n);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  nodes.forEach((_, i) => {
    const angle = (i / Math.max(1, n)) * Math.PI * 2;
    const radius = 250 + rand() * 200;
    x[i] = Math.cos(angle) * radius;
    y[i] = Math.sin(angle) * radius;
  });
  const links = edges
    .map((edge) => ({ a: index.get(edge.a), b: index.get(edge.b), w: 0.4 + Math.min(1, edge.risk * 2) }))
    .filter((link): link is { a: number; b: number; w: number } => link.a !== undefined && link.b !== undefined);
  const k = Math.sqrt((SIZE * SIZE) / Math.max(1, n)) * 0.55;
  const iterations = n > 220 ? 180 : 280;
  let temperature = SIZE / 8;
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);
  for (let step = 0; step < iterations; step += 1) {
    dx.fill(0);
    dy.fill(0);
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        let ex = x[i] - x[j];
        let ey = y[i] - y[j];
        let d2 = ex * ex + ey * ey;
        if (d2 < 0.01) {
          ex = rand() - 0.5;
          ey = rand() - 0.5;
          d2 = 0.5;
        }
        const force = (k * k) / d2;
        dx[i] += ex * force;
        dy[i] += ey * force;
        dx[j] -= ex * force;
        dy[j] -= ey * force;
      }
    }
    for (const link of links) {
      const ex = x[link.a] - x[link.b];
      const ey = y[link.a] - y[link.b];
      const d = Math.sqrt(ex * ex + ey * ey) || 0.01;
      const force = (d / k) * link.w;
      dx[link.a] -= ex * force;
      dy[link.a] -= ey * force;
      dx[link.b] += ex * force;
      dy[link.b] += ey * force;
    }
    for (let i = 0; i < n; i += 1) {
      dx[i] -= x[i] * 0.1;
      dy[i] -= y[i] * 0.1;
      const d = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]) || 0.01;
      const move = Math.min(d, temperature);
      x[i] += (dx[i] / d) * move;
      y[i] += (dy[i] / d) * move;
    }
    temperature *= 0.985;
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 1) {
    cx += x[i];
    cy += y[i];
  }
  cx /= Math.max(1, n);
  cy /= Math.max(1, n);
  const radii = Array.from({ length: n }, (_, i) => Math.hypot(x[i] - cx, y[i] - cy)).sort((p, q) => p - q);
  const r95 = Math.max(radii[Math.min(n - 1, Math.floor(n * 0.95))] ?? 1, 1);
  const limit = r95 * 1.15;
  const scale = (SIZE * 0.44) / limit;
  const result = new Map<number, { x: number; y: number }>();
  nodes.forEach((node, i) => {
    let px = x[i] - cx;
    let py = y[i] - cy;
    const d = Math.hypot(px, py);
    if (d > limit) {
      px = (px / d) * limit;
      py = (py / d) * limit;
    }
    result.set(node.id, { x: px * scale, y: py * scale });
  });
  return result;
}

function shape_path(status: string, r: number): string {
  if (status === 'confirmed') return `M0 ${-r * 1.25} L${r * 1.25} 0 L0 ${r * 1.25} L${-r * 1.25} 0 Z`;
  if (status === 'suspected') return `M0 ${-r * 1.2} L${r * 1.15} ${r * 0.95} L${-r * 1.15} ${r * 0.95} Z`;
  if (status === 'deceased') return `M${-r} ${-r} H${r} V${r} H${-r} Z`;
  return `M${-r} 0 a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`;
}

export function NetworkGraph({ nodes, edges, selected = null, focus = null, path = [], on_select, height = '32rem', label }: Props) {
  const positions = useMemo(() => layout_graph(nodes, edges), [nodes, edges]);
  const [view, set_view] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const svg_ref = useRef<SVGSVGElement>(null);
  const path_set = useMemo(() => new Set(path), [path]);
  const path_edges = useMemo(() => {
    const keys = new Set<string>();
    for (let i = 0; i + 1 < path.length; i += 1) keys.add(`${Math.min(path[i], path[i + 1])}_${Math.max(path[i], path[i + 1])}`);
    return keys;
  }, [path]);

  const neighbors = useMemo(() => {
    const map = new Map<number, Set<number>>();
    for (const edge of edges) {
      if (!map.has(edge.a)) map.set(edge.a, new Set());
      if (!map.has(edge.b)) map.set(edge.b, new Set());
      map.get(edge.a)!.add(edge.b);
      map.get(edge.b)!.add(edge.a);
    }
    return map;
  }, [edges]);

  useEffect(() => set_view({ x: 0, y: 0, k: 1 }), [nodes]);

  useEffect(() => {
    const target = focus ?? null;
    if (target === null) return;
    const spot = positions.get(target);
    if (spot) set_view({ x: -spot.x * 1.8, y: -spot.y * 1.8, k: 1.8 });
  }, [focus, positions]);

  const zoom = (factor: number) => set_view((current) => ({ ...current, k: Math.min(6, Math.max(0.4, current.k * factor)) }));

  const on_down = (event: ReactPointerEvent<SVGSVGElement>) => {
    drag.current = { x: event.clientX, y: event.clientY, vx: view.x, vy: view.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const on_move = (event: ReactPointerEvent<SVGSVGElement>) => {
    const state = drag.current;
    const box = svg_ref.current?.getBoundingClientRect();
    if (!state || !box) return;
    const unit = SIZE / Math.min(box.width, box.height);
    const delta_x = event.clientX - state.x;
    const delta_y = event.clientY - state.y;
    if (Math.abs(delta_x) + Math.abs(delta_y) > 3) state.moved = true;
    set_view((current) => ({ ...current, x: state.vx + delta_x * unit, y: state.vy + delta_y * unit }));
  };
  const on_up = () => {
    if (drag.current && !drag.current.moved) on_select?.(null);
    drag.current = null;
  };

  const active = selected ?? null;
  const near = active !== null ? neighbors.get(active) : undefined;
  const node_radius = (node: GraphNode) => 7 + node.size * 15;

  return (
    <div className="graph_stage" style={{ height }}>
      <svg
        ref={svg_ref}
        viewBox={`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={label}
        onPointerDown={on_down}
        onPointerMove={on_move}
        onPointerUp={on_up}
        onWheel={(event) => zoom(event.deltaY < 0 ? 1.12 : 0.89)}
      >
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {edges.map((edge) => {
            const a = positions.get(edge.a);
            const b = positions.get(edge.b);
            if (!a || !b) return null;
            const key = `${Math.min(edge.a, edge.b)}_${Math.max(edge.a, edge.b)}`;
            const on_path = path_edges.has(key);
            const linked = active !== null && (edge.a === active || edge.b === active);
            const dim = active !== null && !linked && !on_path;
            const band = edge.risk >= 0.25 ? 'high' : edge.risk >= 0.08 ? 'medium' : 'low';
            return <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`g_edge g_edge_${band}${on_path ? ' g_edge_path' : ''}${dim ? ' g_dim' : ''}`} strokeWidth={(on_path ? 4.5 : 1 + Math.min(4, edge.risk * 8)) / Math.sqrt(view.k)} />;
          })}
          {nodes.map((node) => {
            const spot = positions.get(node.id);
            if (!spot) return null;
            const r = node_radius(node);
            const is_active = active === node.id;
            const dim = active !== null && !is_active && !near?.has(node.id) && !path_set.has(node.id);
            const show_label = is_active || node.fixed_label || path_set.has(node.id) || (near?.has(node.id) ?? false) || view.k >= 2.2;
            return (
              <g
                key={node.id}
                transform={`translate(${spot.x} ${spot.y})`}
                className={`g_node g_status_${node.status}${is_active ? ' g_active' : ''}${dim ? ' g_dim' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`${node.label}, ${node.status}`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  on_select?.(node.id);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    on_select?.(node.id);
                  }
                }}
              >
                {node.ring ? <circle r={r + 7} className="g_ring" /> : null}
                {node.status === 'exposed' ? <circle r={r + 4} className="g_exposed_ring" /> : null}
                <path d={shape_path(node.status, r)} className="g_shape" />
                {show_label ? (
                  <text y={r + 18} textAnchor="middle" className="g_label">
                    {node.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="graph_controls">
        <IconButton icon="zoom_in" label="Zoom In" onClick={() => zoom(1.3)} />
        <IconButton icon="zoom_out" label="Zoom Out" onClick={() => zoom(0.77)} />
        <IconButton icon="fit" label="Reset View" onClick={() => set_view({ x: 0, y: 0, k: 1 })} />
      </div>
    </div>
  );
}

export function GraphLegend() {
  const items: [string, string][] = [
    ['confirmed', 'Confirmed (Diamond)'],
    ['suspected', 'Suspected (Triangle)'],
    ['exposed', 'Exposed (Ringed Circle)'],
    ['recovered', 'Recovered (Circle)'],
    ['healthy', 'Healthy (Circle)'],
    ['deceased', 'Deceased (Square)'],
  ];
  return (
    <Row as="ul" justify="center" wrap className="graph_legend" aria-label="Legend">
      {items.map(([status, text]) => (
        <li key={status}>
          <svg viewBox="-14 -14 28 28" width="18" height="18" aria-hidden="true" className={`g_status_${status}`}>
            <path d={shape_path(status, 8)} className="g_shape" />
          </svg>
          {text}
        </li>
      ))}
      <li>
        <span className="g_edge_key g_edge_high" /> High Risk Link
      </li>
      <li>
        <span className="g_edge_key g_edge_medium" /> Medium
      </li>
      <li>
        <span className="g_edge_key g_edge_low" /> Low
      </li>
    </Row>
  );
}
