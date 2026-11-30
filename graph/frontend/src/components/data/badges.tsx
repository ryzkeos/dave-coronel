import { humanize } from '../../lib/format';
import { Icon, type IconName } from '../ui/icon';

type Tone = 'error' | 'warning' | 'success' | 'info' | 'neutral';

const TONES: Record<string, Tone> = {
  confirmed: 'error',
  positive: 'error',
  high: 'error',
  severe: 'error',
  critical: 'error',
  missed: 'error',
  overdue: 'error',
  symptomatic: 'error',
  quarantine_and_test: 'error',
  suspected: 'warning',
  probable: 'warning',
  medium: 'warning',
  moderate: 'warning',
  pending: 'warning',
  open: 'warning',
  test_and_monitor: 'warning',
  exposed: 'info',
  active: 'info',
  in_progress: 'info',
  monitor: 'info',
  recovered: 'success',
  negative: 'success',
  completed: 'success',
  done: 'success',
  low: 'success',
  mild: 'success',
  ok: 'success',
  healthy: 'success',
  ruled_out: 'success',
};

export function tone_of(value: string): Tone {
  return TONES[value] ?? 'neutral';
}

const ICONS: Record<Tone, IconName | null> = { error: 'alert', warning: 'info', success: 'check', info: 'pulse', neutral: null };

export function Tag({ value, label }: { value: string | null | undefined; label?: string }) {
  if (!value) return <span className="muted">Not Set</span>;
  const tone = tone_of(value);
  const icon = ICONS[tone];
  return (
    <span className={`badge${tone === 'neutral' ? '' : ` badge_${tone}`}`}>
      {icon ? <Icon name={icon} size="0.8rem" /> : null}
      {label ?? humanize(value)}
    </span>
  );
}

export const STATUS_SHAPES: Record<string, string> = {
  confirmed: 'Diamond',
  suspected: 'Triangle',
  deceased: 'Square',
  exposed: 'Circle With Ring',
  recovered: 'Circle',
  healthy: 'Circle',
};
