import { format_text } from '@/shared/utils/format_text';

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const state = percent >= 100 ? 'full' : percent >= 80 ? 'near' : 'open';
  return (
    <div className="meter" role="meter" aria-label={format_text(label)} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} data-state={state}>
      <span className="meter_fill" style={{ width: `${percent}%` }} />
    </div>
  );
}
