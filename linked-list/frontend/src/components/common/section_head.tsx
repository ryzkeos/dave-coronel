import type { ReactNode } from 'react';
import { Marquee } from './marquee';
import { format_text } from '@/shared/utils/format_text';

export function SectionHead({ title, note, action }: { title: string; note?: ReactNode; action?: ReactNode }) {
  return (
    <div className="section_head">
      <h2><Marquee>{format_text(title)}</Marquee></h2>
      {note || action ? <div className="section_head_side">{note}{action}</div> : null}
    </div>
  );
}
