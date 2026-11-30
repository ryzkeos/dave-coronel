"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import {
  MONTH_NAMES,
  WEEKDAYS,
  days_in_month,
  first_weekday,
  format_date_value,
  full_date_label,
  parse_date_value,
  shift_date,
  shift_month,
  to_date_value,
  today_parts,
  type DateParts,
} from "@/shared/utils/date_utils";
import { Button } from "./button";
import { IconButton } from "./icon_button";
import { PickerTrigger } from "./picker_trigger";
import { Popover } from "./popover";
import { Row } from "./row";
import { SelectField } from "./select_field";
import fields from "./text_field.module.css";
import styles from "./date_field.module.css";

interface DateFieldProps {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  invalid?: boolean;
  disabled?: boolean;
  show_slot?: boolean;
}

export function DateField({ label, value, on_change, error, invalid = false, disabled = false, show_slot = true }: DateFieldProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const focus_request = useRef(false);
  const [open, set_open] = useState(false);
  const selected = parse_date_value(value);
  const today = today_parts();
  const [view, set_view] = useState({ year: today.year, month: today.month });
  const [focus, set_focus] = useState<DateParts>(today);
  const focus_value = to_date_value(focus);

  useEffect(() => {
    if (!open || !focus_request.current) return;
    focus_request.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-date="${focus_value}"]`)?.focus({ preventScroll: true });
  }, [open, focus_value, view]);

  function toggle() {
    if (open) {
      set_open(false);
      return;
    }
    const base = selected ?? today;
    set_view({ year: base.year, month: base.month });
    set_focus(base);
    focus_request.current = true;
    set_open(true);
  }

  function choose(parts: DateParts) {
    on_change(to_date_value(parts));
    set_open(false);
  }

  function move_month(step: number) {
    const next = shift_month({ year: view.year, month: view.month, day: focus.day }, step);
    set_view({ year: next.year, month: next.month });
    set_focus(next);
  }

  function on_grid_key(event: KeyboardEvent) {
    let next: DateParts;
    if (event.key === "ArrowLeft") next = shift_date(focus, -1);
    else if (event.key === "ArrowRight") next = shift_date(focus, 1);
    else if (event.key === "ArrowUp") next = shift_date(focus, -7);
    else if (event.key === "ArrowDown") next = shift_date(focus, 7);
    else if (event.key === "PageUp") next = shift_month(focus, -1);
    else if (event.key === "PageDown") next = shift_month(focus, 1);
    else if (event.key === "Home") next = { ...focus, day: 1 };
    else if (event.key === "End") next = { ...focus, day: days_in_month(focus.year, focus.month) };
    else if (event.key === "Enter") {
      event.preventDefault();
      choose(focus);
      return;
    } else return;
    event.preventDefault();
    focus_request.current = true;
    set_focus(next);
    set_view({ year: next.year, month: next.month });
  }

  const count = days_in_month(view.year, view.month);
  const offset = first_weekday(view.year, view.month);
  const first_year = Math.min(today.year - 10, view.year);
  const last_year = Math.max(today.year + 10, view.year);
  const years = Array.from({ length: last_year - first_year + 1 }, (_, index) => first_year + index);

  return (
    <div className={cx(fields.root, styles.root, invalid && fields.invalid)}>
      <PickerTrigger ref={trigger} label={label} display={format_date_value(value)} open={open} icon="calendar" disabled={disabled} invalid={invalid || !!error} on_click={toggle} />
      {show_slot ? <div className={fields.error_slot}>{error ? format_text(error) : null}</div> : null}
      <Popover open={open} anchor={trigger} label={label} on_close={() => set_open(false)}>
        <div className={styles.head}>
          <IconButton compact icon="chevron_left" label="Previous Month" onClick={() => move_month(-1)} />
          <div className={styles.selects}>
            <div className={styles.month}>
              <SelectField
                compact
                label="Month"
                value={String(view.month)}
                onChange={(event) => set_view({ year: view.year, month: Number(event.target.value) })}
                options={MONTH_NAMES.map((name, index) => ({ value: String(index + 1), label: name }))}
              />
            </div>
            <div className={styles.year}>
              <SelectField
                compact
                label="Year"
                value={String(view.year)}
                onChange={(event) => set_view({ year: Number(event.target.value), month: view.month })}
                options={years.map((year) => ({ value: String(year), label: String(year) }))}
              />
            </div>
          </div>
          <IconButton compact icon="chevron_right" label="Next Month" onClick={() => move_month(1)} />
        </div>
        <div ref={grid} className={styles.grid} role="group" aria-label={format_text(`${MONTH_NAMES[view.month - 1]} ${view.year}`)} onKeyDown={on_grid_key}>
          {WEEKDAYS.map((day) => (
            <span key={day} className={styles.weekday} aria-hidden="true">
              {day}
            </span>
          ))}
          {Array.from({ length: offset }, (_, index) => (
            <span key={`blank_${index}`} aria-hidden="true" />
          ))}
          {Array.from({ length: count }, (_, index) => {
            const parts: DateParts = { year: view.year, month: view.month, day: index + 1 };
            const date_value = to_date_value(parts);
            const is_selected = selected !== null && to_date_value(selected) === date_value;
            const is_today = to_date_value(today) === date_value;
            return (
              <button
                key={date_value}
                type="button"
                data-date={date_value}
                className={cx(styles.day, is_today && styles.today, is_selected && styles.chosen)}
                tabIndex={date_value === focus_value ? 0 : -1}
                aria-label={full_date_label(parts)}
                aria-pressed={is_selected}
                aria-current={is_today ? "date" : undefined}
                onClick={() => choose(parts)}
              >
                {index + 1}
              </button>
            );
          })}
        </div>
        <div className={styles.footer}>
          <Row>
            <Button variant="text" onClick={() => { on_change(""); set_open(false); }}>Clear</Button>
            <Button variant="text" onClick={() => choose(today)}>Today</Button>
          </Row>
        </div>
      </Popover>
    </div>
  );
}
