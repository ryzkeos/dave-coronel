import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';
import { Icon, type IconName } from './icon';

type Tone = 'info' | 'success' | 'warning' | 'error';
const ICONS: Record<Tone, IconName> = { info: 'info', success: 'check', warning: 'alert', error: 'alert' };

export function Banner({ tone = 'info', children, action }: { tone?: Tone; children: string; action?: ReactNode }) {
  return (
    <div className={`banner banner_${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={ICONS[tone]} />
      <span className="banner_text">{format_text(children)}</span>
      {action ? <span className="banner_action">{action}</span> : null}
    </div>
  );
}
