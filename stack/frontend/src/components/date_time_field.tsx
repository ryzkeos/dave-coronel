import { join_date_time, split_date_time } from '../lib/date_utils';
import { DateField } from './date_field';
import { Row } from './row';
import { TimeField } from './time_field';

interface DateTimeFieldProps {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  required?: boolean;
}

export function DateTimeField({ label, value, on_change, error, required }: DateTimeFieldProps) {
  const { date, time } = split_date_time(value);
  return (
    <Row justify="between" className="date_time_row" role="group" aria-label={label}>
      <DateField label={`${label} Date`} value={date} error={error} required={required} on_change={(next) => on_change(join_date_time(next, time))} />
      <TimeField label={`${label} Time`} value={time} on_change={(next) => on_change(date ? join_date_time(date, next) : '')} />
    </Row>
  );
}
