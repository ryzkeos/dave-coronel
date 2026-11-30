import { useEffect, useRef, useState } from 'react';
import { format_number, format_short_date } from '../../lib/format';

export interface ChartLine {
  name: string;
  values: number[];
  color: string;
  dashed?: boolean;
  band?: { low: number[]; high: number[] };
}

interface TimeChartProps {
  labels: string[];
  bars?: { name: string; values: number[]; color: string };
  lines?: ChartLine[];
  height?: number;
  label_format?: (label: string) => string;
  y_label?: string;
}

const PAD = { top: 12, right: 12, bottom: 26, left: 40 };

function nice_max(value: number): number {
  if (value <= 4) return 4;
  const unit = 4 * 10 ** Math.max(0, Math.floor(Math.log10(value / 4)));
  return Math.ceil(value / unit) * unit;
}

export function TimeChart({ labels, bars, lines = [], height = 220, label_format = format_short_date, y_label }: TimeChartProps) {
  const [hover, set_hover] = useState<number | null>(null);
  const [W, set_width] = useState(640);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = () => set_width(Math.max(260, Math.round(node.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const count = labels.length;
  if (count === 0) return null;
  const label_every = Math.max(1, Math.ceil(count / Math.max(3, Math.floor(W / 90))));
  const all_values = [...(bars?.values ?? []), ...lines.flatMap((line) => [...line.values, ...(line.band?.high ?? [])])];
  const max = nice_max(Math.max(1, ...all_values));
  const inner_w = W - PAD.left - PAD.right;
  const inner_h = height - PAD.top - PAD.bottom;
  const x_of = (index: number) => PAD.left + (count === 1 ? inner_w / 2 : (index / (count - 1)) * inner_w);
  const y_of = (value: number) => PAD.top + inner_h - (value / max) * inner_h;
  const bar_w = Math.max(1.5, (inner_w / count) * 0.7);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => fraction * max);

  const on_move = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * W;
    const index = Math.round(((x - PAD.left) / inner_w) * (count - 1));
    set_hover(Math.min(count - 1, Math.max(0, index)));
  };

  const series_text = [bars ? `${bars.name} ${bars.values.at(-1) ?? 0}` : '', ...lines.map((line) => `${line.name} ${format_number(line.values.at(-1) ?? 0, 1)}`)].filter(Boolean).join(', ');

  return (
    <figure className="chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`Chart from ${label_format(labels[0])} to ${label_format(labels[count - 1])}. Latest: ${series_text}`} onPointerMove={on_move} onPointerLeave={() => set_hover(null)}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y_of(tick)} y2={y_of(tick)} className="chart_grid" />
            <text x={PAD.left - 6} y={y_of(tick) + 4} textAnchor="end" className="chart_tick">
              {format_number(tick, tick % 1 ? 1 : 0)}
            </text>
          </g>
        ))}
        {labels.map((label, index) =>
          index % label_every === 0 ? (
            <text key={label} x={x_of(index)} y={height - 8} textAnchor="middle" className="chart_tick">
              {label_format(label)}
            </text>
          ) : null,
        )}
        {bars?.values.map((value, index) => (
          <rect key={labels[index]} x={x_of(index) - bar_w / 2} y={y_of(value)} width={bar_w} height={Math.max(0, y_of(0) - y_of(value))} fill={bars.color} opacity={0.55} />
        ))}
        {lines.map((line) => (
          <g key={line.name}>
            {line.band ? (
              <path
                d={`${line.band.high.map((value, index) => `${index === 0 ? 'M' : 'L'}${x_of(index)},${y_of(value)}`).join(' ')} ${[...line.band.low].reverse().map((value, index) => `L${x_of(count - 1 - index)},${y_of(value)}`).join(' ')} Z`}
                fill={line.color}
                opacity={0.14}
              />
            ) : null}
            <polyline points={line.values.map((value, index) => `${x_of(index)},${y_of(value)}`).join(' ')} fill="none" stroke={line.color} strokeWidth={2.2} strokeDasharray={line.dashed ? '6 5' : undefined} strokeLinejoin="round" />
          </g>
        ))}
        {hover !== null ? <line x1={x_of(hover)} x2={x_of(hover)} y1={PAD.top} y2={PAD.top + inner_h} className="chart_cursor" /> : null}
      </svg>
      <figcaption className="chart_legend">
        {bars ? (
          <span>
            <i style={{ background: bars.color, opacity: 0.55 }} className="chart_key chart_key_bar" />
            {bars.name}
          </span>
        ) : null}
        {lines.map((line) => (
          <span key={line.name}>
            <i style={{ background: line.color }} className={`chart_key${line.dashed ? ' chart_key_dashed' : ''}`} />
            {line.name}
          </span>
        ))}
        {y_label ? <span className="muted chart_unit">{y_label}</span> : null}
      </figcaption>
      {hover !== null ? (
        <div className="chart_tip" role="status">
          <strong>{label_format(labels[hover])}</strong>
          {bars ? <span>{`${bars.name}: ${format_number(bars.values[hover], 0)}`}</span> : null}
          {lines.map((line) => (
            <span key={line.name}>{`${line.name}: ${format_number(line.values[hover], 1)}`}</span>
          ))}
        </div>
      ) : null}
    </figure>
  );
}

export interface BarItem {
  label: string;
  value: number;
  note?: string;
}

export function BarList({ items, color = 'var(--color-primary)', format = (value: number) => String(value) }: { items: BarItem[]; color?: string; format?: (value: number) => string }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className="bar_list">
      {items.map((item) => (
        <li key={item.label}>
          <span className="bar_label" title={item.label}>
            {item.label}
          </span>
          <span className="bar_track" aria-hidden="true">
            <span className="bar_fill" style={{ width: `${(item.value / max) * 100}%`, background: color }} />
          </span>
          <span className="bar_value">{format(item.value)}</span>
        </li>
      ))}
    </ul>
  );
}
