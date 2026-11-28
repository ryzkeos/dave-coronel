import { useCallback, useId, useRef, useState } from 'react';
import { format_time_display, parse_time, to_time_string } from '../lib/date_utils';
import { ClockIcon } from './icons';
import { Popover } from './popover';
import { Row } from './row';

interface TimeFieldProps {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  required?: boolean;
  id?: string;
}

const hours = Array.from({ length: 12 }, (_, index) => index + 1);
const minutes = Array.from({ length: 12 }, (_, index) => index * 5);

export function TimeField({ label, value, on_change, error, required, id }: TimeFieldProps) {
  const auto_id = useId();
  const field_id = id ?? auto_id;
  const trigger_ref = useRef<HTMLButtonElement>(null);
  const [is_open, set_is_open] = useState(false);
  const parts = parse_time(value);
  const hour_12 = parts ? (parts.hour % 12 === 0 ? 12 : parts.hour % 12) : null;
  const is_pm = parts ? parts.hour >= 12 : false;
  const close = useCallback(() => set_is_open(false), []);

  const commit = (next_hour_12: number, next_minute: number, next_pm: boolean) => {
    const hour = (next_hour_12 % 12) + (next_pm ? 12 : 0);
    on_change(to_time_string({ hour, minute: next_minute }));
  };

  const class_names = ['field', 'field_picker'];
  if (value) class_names.push('field_filled');
  if (error) class_names.push('field_has_error');

  return (
    <div className={class_names.join(' ')}>
      <button
        ref={trigger_ref}
        id={field_id}
        type="button"
        className="field_trigger"
        aria-haspopup="dialog"
        aria-expanded={is_open}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        onClick={() => (is_open ? close() : set_is_open(true))}
      >
        <span className="field_trigger_value">{format_time_display(value)}</span>
        <ClockIcon className="field_chevron" />
      </button>
      <label htmlFor={field_id}>
        {label}
        {required ? ' *' : ''}
      </label>
      {error && <p className="field_error">{error}</p>}
      {is_open && (
        <Popover trigger_ref={trigger_ref} label={`Choose ${label}`} on_close={close}>
          <Row justify="around" className="time_columns">
            <div className="time_column" role="group" aria-label="Hour">
              {hours.map((hour) => (
                <button
                  key={hour}
                  type="button"
                  className={hour === hour_12 ? 'time_button time_selected' : 'time_button'}
                  data-autofocus={hour === (hour_12 ?? 12) ? '' : undefined}
                  aria-pressed={hour === hour_12}
                  onClick={() => commit(hour, parts?.minute ?? 0, is_pm)}
                >
                  {hour}
                </button>
              ))}
            </div>
            <div className="time_column" role="group" aria-label="Minute">
              {minutes.map((minute) => (
                <button
                  key={minute}
                  type="button"
                  className={minute === parts?.minute ? 'time_button time_selected' : 'time_button'}
                  aria-pressed={minute === parts?.minute}
                  onClick={() => commit(hour_12 ?? 12, minute, is_pm)}
                >
                  {String(minute).padStart(2, '0')}
                </button>
              ))}
            </div>
            <div className="time_column" role="group" aria-label="AM or PM">
              {['AM', 'PM'].map((half) => (
                <button
                  key={half}
                  type="button"
                  className={(half === 'PM') === is_pm && parts ? 'time_button time_selected' : 'time_button'}
                  aria-pressed={(half === 'PM') === is_pm && Boolean(parts)}
                  onClick={() => commit(hour_12 ?? 12, parts?.minute ?? 0, half === 'PM')}
                >
                  {half}
                </button>
              ))}
            </div>
          </Row>
          <Row justify="between" className="picker_foot">
            <button
              type="button"
              className="button"
              onClick={() => {
                on_change('');
                close();
              }}
            >
              Clear
            </button>
            <button type="button" className="button button_primary" onClick={close}>
              Done
            </button>
          </Row>
        </Popover>
      )}
    </div>
  );
}
