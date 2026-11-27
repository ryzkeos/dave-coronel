import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';
import { text_or_dash } from '@/shared/utils/format';

export type DefinitionItem = { label: string; value: ReactNode };

export function DefinitionList({ items }: { items: DefinitionItem[] }) {
  return (
    <dl className="definition_list">
      {items.map((item) => (
        <div key={item.label} className="definition_row">
          <dt>{format_text(item.label)}</dt>
          <dd title={typeof item.value === 'string' ? item.value : undefined}>{typeof item.value === 'string' || typeof item.value === 'number' ? text_or_dash(item.value) : (item.value ?? '-')}</dd>
        </div>
      ))}
    </dl>
  );
}
