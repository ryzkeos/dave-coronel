import type { ReactNode } from 'react';
import { Button } from './button';
import { Row } from './row';
import { Marquee } from './marquee';
import { format_text } from '@/shared/utils/format_text';

type Props = { title: string; subtitle?: ReactNode; actions?: ReactNode; back_href?: string; raw_title?: boolean };

export function PageHead({ title, subtitle, actions, back_href, raw_title = false }: Props) {
  return (
    <header className="page_head">
      <div className="page_head_text">
        <h1><Marquee>{raw_title ? title : format_text(title)}</Marquee></h1>
        {subtitle ? <div className="page_head_sub">{subtitle}</div> : null}
      </div>
      {actions || back_href ? (
        <Row justify="between" className="page_head_actions">
          {actions}
          {back_href ? <Button variant="text" href={back_href}>Back</Button> : null}
        </Row>
      ) : null}
    </header>
  );
}
