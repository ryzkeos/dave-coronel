'use client';

import { useId, type ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';

type Props = { label: string; checked: boolean; on_change: (checked: boolean) => void; error?: string; adorn?: ReactNode; disabled?: boolean };

export function CheckField({ label, checked, on_change, error, adorn, disabled }: Props) {
  const id = useId();
  return (
    <div className="field">
      <div className="check_row">
        <input id={id} type="checkbox" className="check_input" checked={checked} disabled={disabled} onChange={(event) => on_change(event.target.checked)} aria-invalid={Boolean(error) || undefined} aria-describedby={`${id}_error`} />
        <label htmlFor={id} className="check_label">{format_text(label)}</label>
        {adorn}
      </div>
      <p className="field_error" id={`${id}_error`}>{error ? format_text(error) : null}</p>
    </div>
  );
}
