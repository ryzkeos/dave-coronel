"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import {
  format_time_value,
  parse_time_value,
  to_12h,
  to_24h,
  to_time_value,
  type Period,
} from "@/shared/utils/date_utils";
import { Button } from "./button";
import { PickerTrigger } from "./picker_trigger";
import { Popover } from "./popover";
import { Row } from "./row";
import fields from "./text_field.module.css";
import styles from "./time_field.module.css";

interface TimeFieldProps {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  invalid?: boolean;
  disabled?: boolean;
  show_slot?: boolean;
}

const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);
const PERIODS: Period[] = ["AM", "PM"];

function move_in_column(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button"));
  const index = items.indexOf(document.activeElement as HTMLElement);
  const next = event.key === "ArrowDown" ? Math.min(items.length - 1, index + 1) : Math.max(0, index - 1);
  event.preventDefault();
  items[next]?.focus();
}

export function TimeField({ label, value, on_change, error, invalid = false, disabled = false, show_slot = true }: TimeFieldProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, set_open] = useState(false);
  const parsed = parse_time_value(value);
  const twelve = parsed ? to_12h(parsed.hour) : null;

  function commit(hour12: number, minute: number, period: Period) {
    on_change(to_time_value(to_24h(hour12, period), minute));
  }

  return (
    <div className={cx(fields.root, styles.root, invalid && fields.invalid)}>
      <PickerTrigger ref={trigger} label={label} display={format_time_value(value)} open={open} icon="clock" disabled={disabled} invalid={invalid || !!error} on_click={() => set_open((current) => !current)} />
      {show_slot ? <div className={fields.error_slot}>{error ? format_text(error) : null}</div> : null}
      <Popover open={open} anchor={trigger} label={label} on_close={() => set_open(false)}>
        <Row justify="around">
          <div className={styles.column} role="group" aria-label="Hour" onKeyDown={move_in_column}>
            {HOURS.map((hour) => (
              <button
                key={hour}
                type="button"
                className={cx(styles.option, twelve?.hour12 === hour && styles.chosen)}
                aria-pressed={twelve?.hour12 === hour}
                aria-label={`${hour} o'clock`}
                onClick={() => commit(hour, parsed?.minute ?? 0, twelve?.period ?? "AM")}
              >
                {hour}
              </button>
            ))}
          </div>
          <div className={styles.column} role="group" aria-label="Minute" onKeyDown={move_in_column}>
            {MINUTES.map((minute) => (
              <button
                key={minute}
                type="button"
                className={cx(styles.option, parsed?.minute === minute && styles.chosen)}
                aria-pressed={parsed?.minute === minute}
                aria-label={`${minute} minutes`}
                onClick={() => commit(twelve?.hour12 ?? 12, minute, twelve?.period ?? "AM")}
              >
                {String(minute).padStart(2, "0")}
              </button>
            ))}
          </div>
          <div className={styles.column} role="group" aria-label="AM or PM" onKeyDown={move_in_column}>
            {PERIODS.map((period) => (
              <button
                key={period}
                type="button"
                className={cx(styles.option, twelve?.period === period && styles.chosen)}
                aria-pressed={twelve?.period === period}
                onClick={() => commit(twelve?.hour12 ?? 12, parsed?.minute ?? 0, period)}
              >
                {period}
              </button>
            ))}
          </div>
        </Row>
        <div className={styles.footer}>
          <Row justify="between">
            <Button variant="text" onClick={() => { on_change(""); set_open(false); }}>Clear</Button>
            <Button variant="primary" onClick={() => set_open(false)}>Done</Button>
          </Row>
        </div>
      </Popover>
    </div>
  );
}
