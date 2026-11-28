'use client';

import { useCallback, useId, useRef, useState } from 'react';
import { Button } from './button';
import { FieldShell } from './field_shell';
import { Icon } from './icon';
import { Popover } from './popover';
import { Row } from './row';
import { format_time_value, parse_time, to_time_string, type TimeParts } from '@/shared/utils/date_parts';

type Props = {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  invalid?: boolean;
  required?: boolean;
  plain?: boolean;
  name?: string;
  disabled?: boolean;
};

const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);
const PERIODS: TimeParts['period'][] = ['AM', 'PM'];
const DEFAULT_TIME: TimeParts = { hour12: 9, minute: 0, period: 'AM' };

export function TimeField({ label, value, on_change, error, invalid, required, plain, name, disabled }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, set_open] = useState(false);
  const close = useCallback(() => set_open(false), []);
  const shown = format_time_value(value);
  const current = parse_time(value) ?? DEFAULT_TIME;
  const pick = (patch: Partial<TimeParts>) => on_change(to_time_string({ ...current, ...patch }));
  return (
    <>
      <FieldShell id={id} label={label} required={required} plain={plain} float={shown !== ''} error={error} invalid={invalid} adorn={<span className="field_icon"><Icon name="clock" /></span>} adorn_count={1}>
        <button
          ref={trigger}
          id={id}
          name={name}
          type="button"
          className="field_input field_trigger"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={Boolean(error) || invalid || undefined}
          aria-describedby={`${id}_error`}
          aria-required={required || undefined}
          onClick={() => set_open((state) => !state)}
        >
          <span className="field_trigger_text">{shown || ' '}</span>
        </button>
      </FieldShell>
      <Popover open={open} trigger={trigger} on_close={close} label={`${label} Picker`} width="16rem">
        <div className="time_picker">
          <div className="time_columns">
            <div className="time_column" role="group" aria-label="Hour">
              {HOURS.map((hour) => (
                <button key={hour} type="button" className="time_option" data-autofocus={hour === current.hour12 ? '' : undefined} aria-pressed={value !== '' && current.hour12 === hour} onClick={() => pick({ hour12: hour })}>{hour}</button>
              ))}
            </div>
            <div className="time_column" role="group" aria-label="Minute">
              {MINUTES.map((minute) => (
                <button key={minute} type="button" className="time_option" aria-pressed={value !== '' && current.minute === minute} onClick={() => pick({ minute })}>{String(minute).padStart(2, '0')}</button>
              ))}
            </div>
            <div className="time_column" role="group" aria-label="AM or PM">
              {PERIODS.map((period) => (
                <button key={period} type="button" className="time_option" aria-pressed={value !== '' && current.period === period} onClick={() => pick({ period })}>{period}</button>
              ))}
            </div>
          </div>
          <Row justify="between" className="calendar_foot">
            <Button variant="text" disabled={value === ''} onClick={() => { on_change(''); close(); }}>Clear</Button>
            <Button variant="primary" onClick={close}>Done</Button>
          </Row>
        </div>
      </Popover>
    </>
  );
}
