import type { ReactNode } from 'react';
import { Row } from './row';
import { format_text } from '@/shared/utils/format_text';

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="form_grid">{children}</div>;
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="form_section">
      <legend>{format_text(title)}</legend>
      {children}
    </fieldset>
  );
}

export function FormActions({ children }: { children: ReactNode }) {
  return <Row justify="between" className="form_actions">{children}</Row>;
}
