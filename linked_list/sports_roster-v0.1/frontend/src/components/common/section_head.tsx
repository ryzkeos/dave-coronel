import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';

export function SectionHead({ title, note, action }: { title: string; note?: ReactNode; action?: ReactNode }) {
  return (
    <div className="section_head">
      <h2>{format_text(title)}</h2>
      {note || action ? <div className="section_head_side">{note}{action}</div> : null}
    </div>
  );
}
