import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  MONTH_NAMES,
  WEEKDAY_SHORT,
  add_days,
  add_months,
  days_in_month,
  format_calendar_date,
  parse_iso_date,
  to_iso_date,
  today_iso,
  weekday_of,
  type CalendarDate,
} from "../../shared/utils/date_utils";
import { IconButton } from "./button";
import { Icon } from "./icon";
import { PickerTrigger } from "./picker_trigger";
import { Popover } from "./popover";
import { Row } from "./row";

interface DateFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  id?: string;
}

export function DateField({ label, value, onChange, min, max, error, hint, disabled, id }: DateFieldProps) {
  const generated_id = useId();
  const input_id = id ?? generated_id;

  const [open, set_open] = useState(false);
  const control = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const selected = parse_iso_date(value);
  const min_date = parse_iso_date(min);
  const max_date = parse_iso_date(max);
  const [focused, set_focused] = useState<CalendarDate>(() => selected ?? parse_iso_date(today_iso())!);

  const allowed = (date: CalendarDate) => {
    const iso = to_iso_date(date);
    return (!min_date || iso >= to_iso_date(min_date)) && (!max_date || iso <= to_iso_date(max_date));
  };

  const open_calendar = () => {
    if (disabled) return;
    let start = selected ?? parse_iso_date(today_iso())!;
    if (!allowed(start)) start = min_date && to_iso_date(start) < to_iso_date(min_date) ? min_date : (max_date ?? start);
    set_focused(start);
    set_open(true);
  };

  const close = (restore_focus: boolean) => {
    set_open(false);
    if (restore_focus) input.current?.focus();
  };

  const toggle = () => (open ? close(false) : open_calendar());

  const pick = (date: CalendarDate) => {
    if (!allowed(date)) return;
    onChange(to_iso_date(date));
    close(true);
  };

  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    if (active && panel.current?.contains(active) && !active.closest('[role="grid"]')) return;
    panel.current?.querySelector<HTMLElement>('[data-focus="true"]')?.focus();
  }, [open, focused.day, focused.month, focused.year]);

  const on_panel_key = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (!(event.target as HTMLElement).closest('[role="grid"]')) return;
    const keys: Record<string, () => CalendarDate> = {
      ArrowLeft: () => add_days(focused, -1),
      ArrowRight: () => add_days(focused, 1),
      ArrowUp: () => add_days(focused, -7),
      ArrowDown: () => add_days(focused, 7),
      Home: () => add_days(focused, -weekday_of(focused)),
      End: () => add_days(focused, 6 - weekday_of(focused)),
      PageUp: () => add_months(focused, event.shiftKey ? -12 : -1),
      PageDown: () => add_months(focused, event.shiftKey ? 12 : 1),
    };
    if (event.key === "Tab") {
      set_open(false);
    } else if (keys[event.key]) {
      event.preventDefault();
      set_focused(keys[event.key]!());
    }
  };

  const on_input_key = (event: KeyboardEvent) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault();
      open_calendar();
    }
    if ((event.key === "Backspace" || event.key === "Delete") && value && !disabled) onChange("");
  };

  const lead = weekday_of({ year: focused.year, month: focused.month, day: 1 });
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days_in_month(focused.year, focused.month) }, (_, index) => index + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const today = parse_iso_date(today_iso())!;
  const grid_title = `${MONTH_NAMES[focused.month - 1]} ${focused.year}`;

  const first_year = Math.min(min_date?.year ?? focused.year - 50, focused.year);
  const last_year = Math.max(max_date?.year ?? focused.year + 50, focused.year);
  const years = Array.from({ length: last_year - first_year + 1 }, (_, index) => first_year + index);

  const jump = (year: number, month: number) => set_focused({ year, month, day: Math.min(focused.day, days_in_month(year, month)) });

  return (
    <PickerTrigger
      id={input_id}
      label={label}
      text={format_calendar_date(value)}
      icon="calendar"
      open={open}
      open_label={`Open Calendar for ${label}`}
      control={control}
      input={input}
      on_toggle={toggle}
      on_key_down={on_input_key}
      disabled={disabled}
      error={error}
      hint={hint}
    >
      <Popover open={open} anchor={control} label={`Choose ${label}`} on_close={close} on_key_down={on_panel_key} panel_ref={panel} class_name="calendar">
        <div className="calendar_head">
          <IconButton label="Previous Month" onClick={() => set_focused(add_months(focused, -1))}>
            <Icon name="chevron_left" size={18} />
          </IconButton>
          <Row justify="center" className="calendar_selects">
            <span className="calendar_select_wrap">
              <select className="calendar_select" aria-label="Month" value={focused.month} onChange={(event) => jump(focused.year, Number(event.target.value))}>
                {MONTH_NAMES.map((name, index) => (
                  <option key={name} value={index + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <Icon name="chevron_down" size={14} />
            </span>
            <span className="calendar_select_wrap">
              <select className="calendar_select" aria-label="Year" value={focused.year} onChange={(event) => jump(Number(event.target.value), focused.month)}>
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <Icon name="chevron_down" size={14} />
            </span>
          </Row>
          <IconButton label="Next Month" onClick={() => set_focused(add_months(focused, 1))}>
            <Icon name="chevron_right" size={18} />
          </IconButton>
        </div>
        <div className="calendar_grid" role="grid" aria-label={grid_title}>
          <div className="calendar_row" role="row">
            {WEEKDAY_SHORT.map((name) => (
              <span key={name} className="calendar_weekday" role="columnheader">
                {name}
              </span>
            ))}
          </div>
          {Array.from({ length: cells.length / 7 }, (_, week) => (
            <div key={week} className="calendar_row" role="row">
              {cells.slice(week * 7, week * 7 + 7).map((day, index) => {
                if (day === null) return <span key={index} className="calendar_blank" role="gridcell" />;
                const date = { year: focused.year, month: focused.month, day };
                const iso = to_iso_date(date);
                const is_selected = selected !== null && iso === to_iso_date(selected);
                const is_today = iso === to_iso_date(today);
                const is_focus = day === focused.day;
                return (
                  <span key={index} role="gridcell" aria-selected={is_selected}>
                    <button
                      type="button"
                      className={`calendar_day${is_selected ? " calendar_selected" : ""}${is_today ? " calendar_today" : ""}`}
                      tabIndex={is_focus ? 0 : -1}
                      data-focus={is_focus ? "true" : undefined}
                      disabled={!allowed(date)}
                      aria-label={`${day} ${MONTH_NAMES[date.month - 1]} ${date.year}`}
                      aria-current={is_today ? "date" : undefined}
                      onClick={() => pick(date)}
                    >
                      {day}
                    </button>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <Row justify="between" className="calendar_foot">
          <button type="button" className="calendar_link" disabled={!allowed(today)} onClick={() => pick(today)}>
            Today
          </button>
          <button
            type="button"
            className="calendar_link"
            disabled={!value}
            onClick={() => {
              onChange("");
              close(true);
            }}
          >
            Clear
          </button>
        </Row>
      </Popover>
    </PickerTrigger>
  );
}
