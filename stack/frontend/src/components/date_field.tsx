import { useCallback, useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  add_days,
  add_months,
  days_in_month,
  first_weekday,
  format_date_display,
  format_date_label,
  month_name,
  parse_date,
  to_date_string,
  today_parts,
  weekday_short,
  type DateParts,
} from '../lib/date_utils';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, ChevronDownIcon } from './icons';
import { Popover } from './popover';
import { Row } from './row';

interface DateFieldProps {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  required?: boolean;
  min_year?: number;
  max_year?: number;
  id?: string;
}

export function DateField({ label, value, on_change, error, required, min_year = 1900, max_year = 2100, id }: DateFieldProps) {
  const auto_id = useId();
  const field_id = id ?? auto_id;
  const trigger_ref = useRef<HTMLButtonElement>(null);
  const [is_open, set_is_open] = useState(false);
  const selected = parse_date(value);
  const [focus_date, set_focus_date] = useState<DateParts>(() => selected ?? today_parts());
  const close = useCallback(() => set_is_open(false), []);

  const open = () => {
    set_focus_date(selected ?? today_parts());
    set_is_open(true);
  };

  const choose = (parts: DateParts) => {
    on_change(to_date_string(parts));
    close();
  };

  const handle_grid_key = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, () => DateParts> = {
      ArrowLeft: () => add_days(focus_date, -1),
      ArrowRight: () => add_days(focus_date, 1),
      ArrowUp: () => add_days(focus_date, -7),
      ArrowDown: () => add_days(focus_date, 7),
      PageUp: () => add_months(focus_date, -1),
      PageDown: () => add_months(focus_date, 1),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      const next = move();
      if (next.year >= min_year && next.year <= max_year) set_focus_date(next);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      choose(focus_date);
    }
  };

  const total_days = days_in_month(focus_date.year, focus_date.month);
  const offset = first_weekday(focus_date.year, focus_date.month);
  const today = today_parts();
  const years = Array.from({ length: max_year - min_year + 1 }, (_, index) => min_year + index);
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
        onClick={() => (is_open ? close() : open())}
      >
        <span className="field_trigger_value">{format_date_display(value)}</span>
        <CalendarIcon className="field_chevron" />
      </button>
      <label htmlFor={field_id}>
        {label}
        {required ? ' *' : ''}
      </label>
      {error && <p className="field_error">{error}</p>}
      {is_open && (
        <Popover trigger_ref={trigger_ref} label={`Choose ${label}`} on_close={close}>
          <Row justify="between" className="picker_head">
            <button type="button" className="icon_button" aria-label="Previous month" title="Previous month" onClick={() => set_focus_date(add_months(focus_date, -1))}>
              <ChevronLeftIcon />
            </button>
            <Row justify="center" className="picker_selects">
              <span className="picker_select">
                <select aria-label="Month" value={focus_date.month} onChange={(event) => set_focus_date({ ...focus_date, month: Number(event.target.value), day: Math.min(focus_date.day, days_in_month(focus_date.year, Number(event.target.value))) })}>
                  {Array.from({ length: 12 }, (_, index) => (
                    <option key={index} value={index + 1}>
                      {month_name(index + 1)}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="picker_select_icon" />
              </span>
              <span className="picker_select">
                <select aria-label="Year" value={focus_date.year} onChange={(event) => set_focus_date({ ...focus_date, year: Number(event.target.value), day: Math.min(focus_date.day, days_in_month(Number(event.target.value), focus_date.month)) })}>
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="picker_select_icon" />
              </span>
            </Row>
            <button type="button" className="icon_button" aria-label="Next month" title="Next month" onClick={() => set_focus_date(add_months(focus_date, 1))}>
              <ChevronRightIcon />
            </button>
          </Row>
          <div className="day_grid" role="grid" aria-label={`${month_name(focus_date.month)} ${focus_date.year}`} onKeyDown={handle_grid_key}>
            {weekday_short.map((name) => (
              <span key={name} className="day_name" aria-hidden="true">
                {name}
              </span>
            ))}
            {Array.from({ length: offset }, (_, index) => (
              <span key={`blank_${index}`} />
            ))}
            {Array.from({ length: total_days }, (_, index) => {
              const day = index + 1;
              const parts = { year: focus_date.year, month: focus_date.month, day };
              const is_selected = selected?.year === parts.year && selected.month === parts.month && selected.day === day;
              const is_today = today.year === parts.year && today.month === parts.month && today.day === day;
              const is_focus = focus_date.day === day;
              const class_names = ['day_button'];
              if (is_selected) class_names.push('day_selected');
              if (is_today) class_names.push('day_today');
              return (
                <button
                  key={day}
                  type="button"
                  className={class_names.join(' ')}
                  tabIndex={is_focus ? 0 : -1}
                  data-autofocus={is_focus ? '' : undefined}
                  aria-label={format_date_label(parts)}
                  aria-pressed={is_selected}
                  onClick={() => choose(parts)}
                  onFocus={() => set_focus_date(parts)}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <Row justify="between" className="picker_foot">
            <button type="button" className="button" onClick={() => choose(today_parts())}>
              Today
            </button>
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
          </Row>
        </Popover>
      )}
    </div>
  );
}
