import { Row } from './row';
import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';
import { Icon, type IconName } from './icon';

type Props = { icon?: IconName; title: string; body?: string; action?: ReactNode; tone?: 'default' | 'error' };

export function EmptyState({ icon = 'inbox', title, body, action, tone = 'default' }: Props) {
  return (
    <div className={`empty_state${tone === 'error' ? ' empty_state_error' : ''}`}>
      <span className="empty_state_badge"><Icon name={icon} /></span>
      <h2>{format_text(title)}</h2>
      {body ? <p>{format_text(body)}</p> : null}
      {action ? <Row justify="center" className="empty_state_action">{action}</Row> : null}
    </div>
  );
}
