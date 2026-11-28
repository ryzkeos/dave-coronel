'use client';

import { Row } from './row';
import { format_text } from '@/shared/utils/format_text';

export type SegmentedOption<V extends string> = { value: V; label: string };

export function Segmented<V extends string>({ value, options, on_change, label }: { value: V; options: SegmentedOption<V>[]; on_change: (value: V) => void; label: string }) {
  return (
    <Row justify="around" className="segmented" role="group" aria-label={format_text(label)}>
      {options.map((option) => (
        <button key={option.value} type="button" className="segmented_item" aria-pressed={option.value === value} onClick={() => on_change(option.value)}>
          {format_text(option.label)}
        </button>
      ))}
    </Row>
  );
}
