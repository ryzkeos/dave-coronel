import { useEffect, useId, useRef, useState } from 'react';
import { format_date, today_input } from '../../lib/format';
import { Button, IconButton } from './button';
import { Icon } from './icon';
import { Popover } from './popover';
import { Row } from './row';

interface Common {
  label: string;
  error?: string;
  hint?: string;
  field_class?: string;
  clearable?: boolean;
  disabled?: boolean;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_HEADS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (value: number) => String(value).padStart(2, '0');

interface Ymd {
  y: number;
  m: number;
  d: number;
}

function parse_ymd(value: string): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) } : null;
}

const to_ymd = ({ y, m, d }: Ymd) => `${y}-${pad(m)}-${pad(d)}`;
const days_in = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function shift_days(value: Ymd, amount: number): Ymd {
  const date = new Date(Date.UTC(value.y, value.m - 1, value.d + amount));
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
}

function shift_months(value: Ymd, amount: number): Ymd {
  const index = value.y * 12 + (value.m - 1) + amount;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return { y, m, d: Math.min(value.d, days_in(y, m)) };
}

function Messages({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={`${id}_msg`} className="field_error" role="alert">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={`${id}_msg`} className="field_hint">
      {hint}
    </p>
  ) : null;
}

function MiniSelect({ label, value, on_change, children }: { label: string; value: number; on_change: (value: number) => void; children: React.ReactNode }) {
  return (
    <span className="mini_select">
      <select aria-label={label} value={value} onChange={(event) => on_change(Number(event.target.value))}>
        {children}
      </select>
      <Icon name="chevron_down" size="0.9rem" />
    </span>
  );
}

function CalendarPanel({ value, clearable, on_pick, on_clear }: { value: string; clearable?: boolean; on_pick: (value: string) => void; on_clear: () => void }) {
  const today = parse_ymd(today_input()) as Ymd;
  const selected = parse_ymd(value);
  const [focus, set_focus] = useState<Ymd>(selected ?? today);
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    grid.current?.querySelector<HTMLElement>(`[data-ymd="${to_ymd(focus)}"]`)?.focus();
  }, [focus]);

  const move = (next: Ymd) => {
    moved.current = true;
    set_focus(next);
  };

  const on_key = (event: React.KeyboardEvent) => {
    const steps: Record<string, () => Ymd> = {
      ArrowLeft: () => shift_days(focus, -1),
      ArrowRight: () => shift_days(focus, 1),
      ArrowUp: () => shift_days(focus, -7),
      ArrowDown: () => shift_days(focus, 7),
      PageUp: () => shift_months(focus, -1),
      PageDown: () => shift_months(focus, 1),
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    move(step());
  };

  const first = { y: focus.y, m: focus.m, d: 1 };
  const start = shift_days(first, -new Date(Date.UTC(focus.y, focus.m - 1, 1)).getUTCDay());
  const cells = Array.from({ length: 42 }, (_, index) => shift_days(start, index));
  const year_from = Math.min(1900, focus.y);
  const year_to = Math.max(2100, focus.y);

  return (
    <div className="calendar">
      <Row justify="between" className="calendar_head">
        <IconButton icon="chevron_left" label="Previous Month" onClick={() => move(shift_months(focus, -1))} />
        <Row justify="center" className="calendar_selects">
          <MiniSelect label="Month" value={focus.m} on_change={(m) => move({ ...focus, m, d: Math.min(focus.d, days_in(focus.y, m)) })}>
            {MONTHS.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </MiniSelect>
          <MiniSelect label="Year" value={focus.y} on_change={(y) => move({ ...focus, y, d: Math.min(focus.d, days_in(y, focus.m)) })}>
            {Array.from({ length: year_to - year_from + 1 }, (_, index) => year_from + index).map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </MiniSelect>
        </Row>
        <IconButton icon="chevron_right" label="Next Month" onClick={() => move(shift_months(focus, 1))} />
      </Row>
      <div ref={grid} className="calendar_grid" role="grid" aria-label={`${MONTHS[focus.m - 1]} ${focus.y}`} onKeyDown={on_key}>
        {DAY_HEADS.map((name, index) => (
          <span key={name} className="calendar_dow" role="columnheader" aria-label={WEEKDAYS[index]}>
            {name}
          </span>
        ))}
        {cells.map((cell) => {
          const key = to_ymd(cell);
          const weekday = new Date(Date.UTC(cell.y, cell.m - 1, cell.d)).getUTCDay();
          const is_selected = selected ? key === to_ymd(selected) : false;
          const is_focus = key === to_ymd(focus);
          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              data-ymd={key}
              data-autofocus={is_focus ? '' : undefined}
              tabIndex={is_focus ? 0 : -1}
              aria-selected={is_selected}
              aria-current={key === to_ymd(today) ? 'date' : undefined}
              aria-label={`${WEEKDAYS[weekday]}, ${MONTHS[cell.m - 1]} ${cell.d}, ${cell.y}`}
              className={`calendar_day${cell.m !== focus.m ? ' calendar_day_out' : ''}${is_selected ? ' calendar_day_selected' : ''}${key === to_ymd(today) ? ' calendar_day_today' : ''}`}
              onClick={() => on_pick(key)}
            >
              {cell.d}
            </button>
          );
        })}
      </div>
      <Row justify="between" className="calendar_foot">
        <Button small onClick={() => on_pick(to_ymd(today))}>
          Today
        </Button>
        {clearable ? (
          <Button small onClick={on_clear}>
            Clear
          </Button>
        ) : null}
      </Row>
    </div>
  );
}

function Trigger({ label, display, error, hint, field_class, icon, disabled, children }: Common & { display: string; icon: 'calendar' | 'clock'; children: (anchor: HTMLElement | null, open: boolean, close: () => void) => React.ReactNode }) {
  const id = useId();
  const [anchor, set_anchor] = useState<HTMLButtonElement | null>(null);
  const [open, set_open] = useState(false);
  return (
    <div className={`field field_float field_icon_end${error ? ' field_invalid' : ''}${field_class ? ` ${field_class}` : ''}`}>
      <button
        ref={set_anchor}
        id={id}
        type="button"
        className="field_trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}_msg` : undefined}
        onClick={() => set_open((value) => !value)}
      >
        <span className="field_trigger_text">{display}</span>
      </button>
      <label htmlFor={id}>{label}</label>
      <Icon name={icon} className="field_icon" />
      <Messages id={id} error={error} hint={hint} />
      {children(anchor, open, () => set_open(false))}
    </div>
  );
}

interface DateFieldProps extends Common {
  value: string;
  on_change: (value: string) => void;
}

export function DateField({ label, value, on_change, clearable, ...rest }: DateFieldProps) {
  return (
    <Trigger label={label} display={value ? format_date(value) : ''} icon="calendar" {...rest}>
      {(anchor, open, close) => (
        <Popover open={open} anchor={anchor} on_close={close} label={`Choose ${label}`}>
          <CalendarPanel
            value={value}
            clearable={clearable}
            on_pick={(next) => {
              on_change(next);
              close();
            }}
            on_clear={() => {
              on_change('');
              close();
            }}
          />
        </Popover>
      )}
    </Trigger>
  );
}

interface Clock {
  h12: number;
  minute: number;
  pm: boolean;
}

function parse_time(value: string): Clock | null {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  return { h12: hour % 12 || 12, minute: Number(match[2]), pm: hour >= 12 };
}

const compose_time = ({ h12, minute, pm }: Clock) => `${pad((h12 % 12) + (pm ? 12 : 0))}:${pad(minute)}`;

export function format_clock(value: string): string {
  const clock = parse_time(value);
  return clock ? `${clock.h12}:${pad(clock.minute)} ${clock.pm ? 'PM' : 'AM'}` : '';
}

function TimePanel({ value, clearable, on_change, on_clear, on_done }: { value: string; clearable?: boolean; on_change: (value: string) => void; on_clear: () => void; on_done: () => void }) {
  const current = parse_time(value);
  const base: Clock = current ?? { h12: 9, minute: 0, pm: false };
  const minutes = Array.from({ length: 12 }, (_, index) => index * 5);
  if (!minutes.includes(base.minute)) minutes.push(base.minute);
  minutes.sort((a, b) => a - b);
  const pick = (patch: Partial<Clock>) => on_change(compose_time({ ...base, ...patch }));
  return (
    <div className="time_panel">
      <div className="time_columns">
        <div className="time_col" role="group" aria-label="Hour">
          {Array.from({ length: 12 }, (_, index) => index + 1).map((hour) => (
            <button key={hour} type="button" className="time_option" data-autofocus={current && current.h12 === hour ? '' : hour === 9 && !current ? '' : undefined} aria-pressed={current?.h12 === hour} onClick={() => pick({ h12: hour })}>
              {hour}
            </button>
          ))}
        </div>
        <div className="time_col" role="group" aria-label="Minute">
          {minutes.map((minute) => (
            <button key={minute} type="button" className="time_option" aria-pressed={current?.minute === minute} onClick={() => pick({ minute })}>
              {pad(minute)}
            </button>
          ))}
        </div>
        <div className="time_col time_col_short" role="group" aria-label="AM or PM">
          {[false, true].map((pm) => (
            <button key={String(pm)} type="button" className="time_option" aria-pressed={current ? current.pm === pm : false} onClick={() => pick({ pm })}>
              {pm ? 'PM' : 'AM'}
            </button>
          ))}
        </div>
      </div>
      <Row justify="between" className="calendar_foot">
        {clearable ? (
          <Button small onClick={on_clear}>
            Clear
          </Button>
        ) : null}
        <Button small variant="primary" onClick={on_done}>
          Done
        </Button>
      </Row>
    </div>
  );
}

interface TimeFieldProps extends Common {
  value: string;
  on_change: (value: string) => void;
}

export function TimeField({ label, value, on_change, clearable, ...rest }: TimeFieldProps) {
  return (
    <Trigger label={label} display={format_clock(value)} icon="clock" {...rest}>
      {(anchor, open, close) => (
        <Popover open={open} anchor={anchor} on_close={close} label={`Choose ${label}`}>
          <TimePanel
            value={value}
            clearable={clearable}
            on_change={on_change}
            on_clear={() => {
              on_change('');
              close();
            }}
            on_done={close}
          />
        </Popover>
      )}
    </Trigger>
  );
}

interface DateTimeFieldProps extends Common {
  value: string;
  on_change: (value: string) => void;
}

export function DateTimeField({ label, value, on_change, error, hint, field_class, clearable, disabled }: DateTimeFieldProps) {
  const [date = '', time = ''] = value.split('T');
  const join = (next_date: string, next_time: string) => (next_date ? `${next_date}T${next_time || '09:00'}` : '');
  return (
    <div className={`datetime_field${error ? ' field_invalid_group' : ''}${field_class ? ` ${field_class}` : ''}`}>
      <Row justify="between" className="datetime_row">
        <DateField label={`${label} Date`} value={date} clearable={clearable} disabled={disabled} on_change={(next) => on_change(join(next, time))} />
        <TimeField label={`${label} Time`} value={time.slice(0, 5)} disabled={disabled} on_change={(next) => on_change(join(date || today_input(), next))} />
      </Row>
      {error ? (
        <p className="field_error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="field_hint">{hint}</p>
      ) : null}
    </div>
  );
}
