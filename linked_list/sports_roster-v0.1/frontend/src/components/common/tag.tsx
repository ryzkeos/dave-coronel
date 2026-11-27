import { format_text } from '@/shared/utils/format_text';
import { Icon, type IconName } from './icon';

export type Tone = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'accent';

export function Tag({ tone = 'neutral', icon, children }: { tone?: Tone; icon?: IconName; children: string }) {
  return (
    <span className={`tag tag_${tone}`}>
      {icon ? <Icon name={icon} /> : null}
      {format_text(children)}
    </span>
  );
}

const STATUS: Record<string, { tone: Tone; icon: IconName; label?: string }> = {
  pending: { tone: 'warning', icon: 'clock' },
  approved: { tone: 'success', icon: 'check' },
  rejected: { tone: 'error', icon: 'x' },
  withdrawn: { tone: 'neutral', icon: 'ban' },
  released: { tone: 'neutral', icon: 'log_out' },
  active: { tone: 'success', icon: 'check' },
  injured: { tone: 'warning', icon: 'alert' },
  suspended: { tone: 'error', icon: 'ban' },
  inactive: { tone: 'neutral', icon: 'clock' },
  scheduled: { tone: 'info', icon: 'calendar' },
  cancelled: { tone: 'error', icon: 'x' },
  completed: { tone: 'success', icon: 'check' },
  disabled: { tone: 'neutral', icon: 'ban' },
  going: { tone: 'success', icon: 'check' },
  not_going: { tone: 'error', icon: 'x' },
  maybe: { tone: 'warning', icon: 'help' },
  present: { tone: 'success', icon: 'check' },
  absent: { tone: 'error', icon: 'x' },
  late: { tone: 'warning', icon: 'clock' },
  excused: { tone: 'info', icon: 'info' },
};

export function StatusTag({ status }: { status: string }) {
  const entry = STATUS[status] ?? { tone: 'neutral' as Tone, icon: 'info' as IconName };
  return <Tag tone={entry.tone} icon={entry.icon}>{status.replace(/_/g, ' ')}</Tag>;
}
