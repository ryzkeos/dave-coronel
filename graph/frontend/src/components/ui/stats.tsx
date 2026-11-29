import type { ReactNode } from 'react';
import { Row } from './row';

export function Stat({ value, label, tone }: { value: ReactNode; label: string; tone?: 'success' | 'warning' | 'error' | 'info' }) {
  return (
    <div className={`stat${tone ? ` stat_${tone}` : ''}`}>
      <span className="stat_value">{value}</span>
      <span className="stat_label" title={label}>
        {label}
      </span>
    </div>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return (
    <Row justify="evenly" className="stat_row">
      {children}
    </Row>
  );
}
