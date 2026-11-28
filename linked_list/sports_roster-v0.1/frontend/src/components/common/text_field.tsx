'use client';

import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icon } from './icon';
import { IconButton } from './icon_button';
import { FieldShell } from './field_shell';
import { PasswordHelpDialog } from './password_help';

type Props = {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  required?: boolean;
  adorn?: ReactNode;
  adorn_count?: number;
  grow?: boolean;
  plain?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'required'>;

const ALWAYS_FLOAT = new Set(['date', 'time', 'datetime-local']);

export function TextField({ label, value, on_change, error, required, adorn, adorn_count, grow, plain, type = 'text', ...rest }: Props) {
  const id = useId();
  const picker = ALWAYS_FLOAT.has(type);
  const icon = picker ? <span className="field_icon field_icon_cover"><Icon name={type === 'time' ? 'clock' : 'calendar'} /></span> : null;
  const open_picker = (input: HTMLInputElement) => {
    if (!picker) return;
    try {
      input.showPicker?.();
    } catch {}
  };
  return (
    <FieldShell id={id} label={label} required={required} plain={plain} float={picker || value !== ''} error={error} adorn={adorn ?? icon} adorn_count={adorn ? (adorn_count ?? 1) : picker ? 1 : 0} grow={grow}>
      <input
        {...rest}
        id={id}
        type={type}
        className="field_input"
        value={value}
        onChange={(event) => on_change(event.target.value)}
        onClick={(event) => open_picker(event.currentTarget)}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={`${id}_error`}
        aria-required={required || undefined}
      />
    </FieldShell>
  );
}

type AreaProps = {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  required?: boolean;
  rows?: number;
  maxLength?: number;
  name?: string;
  disabled?: boolean;
};

export function TextArea({ label, value, on_change, error, required, rows = 3, ...rest }: AreaProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} required={required} float={value !== ''} error={error}>
      <textarea {...rest} id={id} rows={rows} className="field_input field_textarea" value={value} onChange={(event) => on_change(event.target.value)} aria-invalid={Boolean(error) || undefined} aria-describedby={`${id}_error`} aria-required={required || undefined} />
    </FieldShell>
  );
}

type PasswordProps = Omit<Props, 'type' | 'adorn' | 'adorn_count' | 'inputMode'> & { show_help?: boolean };

export function PasswordField({ show_help = false, ...props }: PasswordProps) {
  const [visible, set_visible] = useState(false);
  const [help_open, set_help_open] = useState(false);
  const adorn = (
    <>
      {show_help ? <IconButton icon="help" label="Password Rules" onClick={() => set_help_open(true)} /> : null}
      <IconButton icon={visible ? 'eye_off' : 'eye'} label={visible ? 'Hide Password' : 'Show Password'} aria-pressed={visible} onClick={() => set_visible((value) => !value)} />
    </>
  );
  return (
    <>
      <TextField {...props} type={visible ? 'text' : 'password'} adorn={adorn} adorn_count={show_help ? 2 : 1} />
      {show_help ? <PasswordHelpDialog open={help_open} on_close={() => set_help_open(false)} /> : null}
    </>
  );
}
