import { Row } from './row';
import type { CSSProperties } from 'react';

export function Skeleton({ width = '100%', height = '1rem', radius, className = '' }: { width?: string; height?: string; radius?: string; className?: string }) {
  const style: CSSProperties = { width, height, borderRadius: radius };
  return <span className={`skeleton ${className}`.trim()} style={style} aria-hidden="true" />;
}

export function SkeletonRows({ rows = 5, className = '' }: { rows?: number; className?: string }) {
  return (
    <div className={`skeleton_rows ${className}`.trim()} role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height="var(--row_height)" radius="var(--radius_md)" />
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <Row justify="evenly" wrap className="card_grid" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="card card_skeleton">
          <Skeleton width="60%" height="1.25rem" />
          <Skeleton width="40%" />
          <Skeleton height="0.5rem" radius="var(--radius_pill)" />
        </div>
      ))}
    </Row>
  );
}
