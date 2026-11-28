'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from './button';
import { FieldShell } from './field_shell';
import { Icon } from './icon';
import { IconButton } from './icon_button';
import { Popover } from './popover';
import { Row } from './row';
import {
  MONTH_NAMES,
  WEEKDAY_SHORT,
  add_days,
  add_months,
  days_in_month,
  format_date_long,
  format_date_value,
  parse_date,
  to_date_string,
  today_string,
  weekday_of,
} from '@/shared/utils/date_parts';

type Props = {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  invalid?: boolean;
  required?: boolean;
  plain?: boolean;
  min?: string;
  max?: string;
  name?: string;
  disabled?: boolean;
};

export function DateField({ label, value, on_change, error, invalid, required, plain, min, max, name, disabled }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, set_open] = useState(false);
  const close = useCallback(() => set_open(false), []);
  const shown = format_date_value(value);
  return (
    <>
      <FieldShell id={id} label={label} required={required} plain={plain} float={shown !== ''} error={error} invalid={invalid} adorn={<span className="field_icon"><Icon name="calendar" /></span>} adorn_count={1}>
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
          onClick={() => set_open((current) => !current)}
        >
          <span className="field_trigger_text">{shown || ' '}</span>
        </button>
      </FieldShell>
      <Popover open={open} trigger={trigger} on_close={close} label={`${label} Calendar`} width="22rem">
        <Calendar value={value} min={min} max={max} on_pick={(next) => { on_change(next); close(); }} />
      </Popover>
    </>
  );
}

type CalendarProps = { value: string; min?: string; max?: string; on_pick: (value: string) => void };

function Calendar({ value, min, max, on_pick }: CalendarProps) {
  const today = useMemo(() => today_string(), []);
  const start = parse_date(value) ? value : today;
  const [focus_date, set_focus_date] = useState(start);
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const view = parse_date(focus_date) ?? parse_date(today)!;
  const allowed = (date: string) => (!min || date >= min) && (!max || date <= max);

  useEffect(() => {
    const node = grid.current?.querySelector<HTMLElement>(`[data-date="${focus_date}"]`);
    if (moved.current) node?.focus();
  }, [focus_date]);

  const years = useMemo(() => {
    const now = parse_date(today)!.year;
    const low = Math.min(min ? (parse_date(min)?.year ?? now - 100) : now - 100, view.year);
    const high = Math.max(max ? (parse_date(max)?.year ?? now + 10) : now + 10, view.year);
    return Array.from({ length: high - low + 1 }, (_, index) => low + index);
  }, [today, min, max, view.year]);

  const go = (next: string) => {
    moved.current = true;
    set_focus_date(min && next < min ? min : max && next > max ? max : next);
  };

  const key_down = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, () => string> = {
      ArrowLeft: () => add_days(focus_date, -1),
      ArrowRight: () => add_days(focus_date, 1),
      ArrowUp: () => add_days(focus_date, -7),
      ArrowDown: () => add_days(focus_date, 7),
      PageUp: () => add_months(focus_date, -1),
      PageDown: () => add_months(focus_date, 1),
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    go(step());
  };

  const offset = weekday_of(view.year, view.month, 1);
  const total = days_in_month(view.year, view.month);
  const cells: (string | null)[] = [...Array.from({ length: offset }, () => null), ...Array.from({ length: total }, (_, index) => to_date_string({ ...view, day: index + 1 }))];

  const month_shift = (delta: number) => go(add_months(to_date_string({ ...view, day: 1 }), delta));

  return (
    <div className="calendar">
      <Row justify="between" className="calendar_head">
        <IconButton icon="chevron_left" label="Previous Month" onClick={() => month_shift(-1)} />
        <span className="calendar_selects">
          <span className="calendar_select">
            <select aria-label="Month" value={view.month} onChange={(event) => go(add_months(to_date_string({ ...view, day: 1 }), Number(event.target.value) - view.month))}>
              {MONTH_NAMES.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
            </select>
            <Icon name="chevron_down" />
          </span>
          <span className="calendar_select">
            <select aria-label="Year" value={view.year} onChange={(event) => go(add_months(to_date_string({ ...view, day: 1 }), (Number(event.target.value) - view.year) * 12))}>
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
            <Icon name="chevron_down" />
          </span>
        </span>
        <IconButton icon="chevron_right" label="Next Month" onClick={() => month_shift(1)} />
      </Row>
      <div className="calendar_weekdays" aria-hidden="true">
        {WEEKDAY_SHORT.map((day) => <span key={day}>{day}</span>)}
      </div>
      <div ref={grid} className="calendar_grid" role="group" aria-label={`${MONTH_NAMES[view.month - 1]} ${view.year}`} onKeyDown={key_down}>
        {cells.map((date, index) => {
          if (!date) return <span key={`blank_${index}`} />;
          const selected = date === value;
          return (
            <button
              key={date}
              type="button"
              className="calendar_day"
              data-date={date}
              data-today={date === today}
              data-selected={selected}
              data-autofocus={date === focus_date ? '' : undefined}
              tabIndex={date === focus_date ? 0 : -1}
              disabled={!allowed(date)}
              aria-label={format_date_long(date)}
              aria-pressed={selected}
              onClick={() => on_pick(date)}
            >
              {parse_date(date)!.day}
            </button>
          );
        })}
      </div>
      <Row justify="between" className="calendar_foot">
        <Button disabled={!allowed(today)} onClick={() => on_pick(today)}>Today</Button>
        <Button variant="text" disabled={value === ''} onClick={() => on_pick('')}>Clear</Button>
      </Row>
    </div>
  );
}
