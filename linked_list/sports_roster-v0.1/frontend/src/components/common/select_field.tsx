'use client';

import { useId, type SelectHTMLAttributes } from 'react';
import { Icon } from './icon';
import { FieldShell } from './field_shell';

export type SelectOption = { value: string; label: string };

type Props = {
  label: string;
  value: string;
  on_change: (value: string) => void;
  options: SelectOption[];
  error?: string;
  required?: boolean;
  empty_label?: string;
  grow?: boolean;
  plain?: boolean;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange' | 'required'>;

export function SelectField({ label, value, on_change, options, error, required, empty_label = '', grow, plain, ...rest }: Props) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} required={required} plain={plain} float={value !== '' || empty_label !== ''} error={error} adorn={<span className="field_icon"><Icon name="chevron_down" /></span>} adorn_count={1} grow={grow}>
      <select {...rest} id={id} className="field_input field_select" value={value} onChange={(event) => on_change(event.target.value)} aria-invalid={Boolean(error) || undefined} aria-describedby={`${id}_error`} aria-required={required || undefined}>
        <option value="">{empty_label}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}
