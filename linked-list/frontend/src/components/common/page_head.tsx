import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from './icon';
import { Row } from './row';
import { Marquee } from './marquee';
import { format_text } from '@/shared/utils/format_text';

type Props = { title: string; subtitle?: ReactNode; actions?: ReactNode; back_href?: string; raw_title?: boolean };

export function PageHead({ title, subtitle, actions, back_href, raw_title = false }: Props) {
  return (
    <header className="page_head">
      <div className="page_head_text">
        {back_href ? <Link href={back_href} className="back_link"><Icon name="chevron_left" />Back</Link> : null}
        <h1><Marquee>{raw_title ? title : format_text(title)}</Marquee></h1>
        {subtitle ? <div className="page_head_sub">{subtitle}</div> : null}
      </div>
      {actions ? (
        <Row justify="evenly" className="page_head_actions">
          {actions}
        </Row>
      ) : null}
    </header>
  );
}
