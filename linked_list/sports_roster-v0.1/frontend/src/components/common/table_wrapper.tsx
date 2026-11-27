import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';

export function TableWrapper({ label, children, min_width = '48rem' }: { label: string; children: ReactNode; min_width?: string }) {
  return (
    <div className="table_wrapper" role="region" aria-label={format_text(label)} tabIndex={0}>
      <div className="table_inner" style={{ minWidth: min_width }}>{children}</div>
    </div>
  );
}
