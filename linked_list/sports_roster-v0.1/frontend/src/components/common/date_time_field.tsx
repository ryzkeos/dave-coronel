'use client';

import { DateField } from './date_field';
import { Row } from './row';
import { TimeField } from './time_field';
import { today_string } from '@/shared/utils/date_parts';

type Props = {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  required?: boolean;
  plain?: boolean;
};

const DEFAULT_TIME = '09:00';

export function DateTimeField({ label, value, on_change, error, required, plain }: Props) {
  const [date = '', time = ''] = value.split('T');
  const set_date = (next: string) => on_change(next === '' ? '' : `${next}T${time || DEFAULT_TIME}`);
  const set_time = (next: string) => on_change(next === '' ? (date ? `${date}T` : '') : `${date || today_string()}T${next}`);
  return (
    <Row justify="between" className="datetime_row">
      <DateField label={`${label} Date`} value={date} on_change={set_date} error={error} required={required} plain={plain} />
      <TimeField label={`${label} Time`} value={time} on_change={set_time} invalid={Boolean(error)} required={required} plain={plain} />
    </Row>
  );
}
