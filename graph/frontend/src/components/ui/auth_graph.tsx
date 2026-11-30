import { useMemo, type CSSProperties } from 'react';

interface GraphNode {
  id: number;
  x: number;
  y: number;
  hop: number;
}

interface GraphEdge {
  from: number;
  to: number;
  hop: number;
}

const WIDTH = 600;
const HEIGHT = 760;
const COLUMNS = 5;
const ROWS = 7;
const MAX_HOP = 4;

function random_source(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build_graph() {
  const random = random_source(41);
  const cell_w = WIDTH / COLUMNS;
  const cell_h = HEIGHT / ROWS;
  const nodes: GraphNode[] = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      nodes.push({
        id: nodes.length,
        x: Math.round((column + 0.5) * cell_w + (random() - 0.5) * cell_w * 0.62),
        y: Math.round((row + 0.5) * cell_h + (random() - 0.5) * cell_h * 0.62),
        hop: -1,
      });
    }
  }
  const pairs = new Set<string>();
  const links: [number, number][] = [];
  for (const node of nodes) {
    const nearest = nodes
      .filter((other) => other.id !== node.id)
      .sort((a, b) => (a.x - node.x) ** 2 + (a.y - node.y) ** 2 - ((b.x - node.x) ** 2 + (b.y - node.y) ** 2))
      .slice(0, 3);
    for (const other of nearest) {
      const key = node.id < other.id ? `${node.id}-${other.id}` : `${other.id}-${node.id}`;
      if (pairs.has(key)) continue;
      pairs.add(key);
      links.push([node.id, other.id]);
    }
  }
  const adjacency = new Map<number, number[]>();
  for (const [a, b] of links) {
    (adjacency.get(a) ?? adjacency.set(a, []).get(a)!).push(b);
    (adjacency.get(b) ?? adjacency.set(b, []).get(b)!).push(a);
  }
  const start = Math.floor(ROWS / 2) * COLUMNS + Math.floor(COLUMNS / 2);
  nodes[start].hop = 0;
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of adjacency.get(current) ?? []) {
      if (nodes[next].hop === -1) {
        nodes[next].hop = nodes[current].hop + 1;
        queue.push(next);
      }
    }
  }
  const edges: GraphEdge[] = links.map(([from, to]) => ({ from, to, hop: Math.max(nodes[from].hop, nodes[to].hop) }));
  return { nodes, edges, start };
}

const band = (hop: number) => (hop === 0 ? 'index' : hop === 1 ? 'high' : hop === 2 ? 'medium' : 'low');

export function AuthGraph() {
  const { nodes, edges } = useMemo(build_graph, []);
  return (
    <svg className="auth_graph" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g>
        {edges.map((edge) => {
          const a = nodes[edge.from];
          const b = nodes[edge.to];
          const reached = edge.hop <= MAX_HOP && a.hop >= 0 && b.hop >= 0;
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              className={reached ? `auth_edge auth_edge_${band(Math.max(1, edge.hop))}` : 'auth_edge'}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              style={reached ? ({ '--hop': edge.hop } as CSSProperties) : undefined}
            />
          );
        })}
      </g>
      <g>
        {nodes.map((node) => {
          const reached = node.hop >= 0 && node.hop <= MAX_HOP;
          return (
            <g key={node.id} className={reached ? `auth_node auth_node_${band(node.hop)}` : 'auth_node'} style={reached ? ({ '--hop': node.hop } as CSSProperties) : undefined}>
              <circle className="auth_node_ring" cx={node.x} cy={node.y} r={node.hop === 0 ? 20 : 13} />
              <circle className="auth_node_dot" cx={node.x} cy={node.y} r={node.hop === 0 ? 8 : 5} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
