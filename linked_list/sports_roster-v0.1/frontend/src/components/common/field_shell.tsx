import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';

type Props = {
  id: string;
  label: string;
  required?: boolean;
  float: boolean;
  error?: string;
  adorn?: ReactNode;
  adorn_count?: number;
  children: ReactNode;
  grow?: boolean;
};

export function FieldShell({ id, label, required, float, error, adorn, adorn_count = 0, children, grow }: Props) {
  return (
    <div className={`field${grow ? ' field_grow' : ''}`}>
      <div className="field_box" data-float={float} data-adorn={adorn_count} data-invalid={Boolean(error)}>
        {children}
        <label className="field_label" htmlFor={id}>
          {format_text(label)}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
        {adorn ? <span className="field_adorn">{adorn}</span> : null}
      </div>
      <p className="field_error" id={`${id}_error`}>{error ? format_text(error) : null}</p>
    </div>
  );
}
