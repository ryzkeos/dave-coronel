import { useId, useRef, useState, type KeyboardEvent } from "react";
import { format_clock } from "../../shared/utils/date_utils";
import { PickerTrigger } from "./picker_trigger";
import { Popover } from "./popover";
import { Row } from "./row";

interface TimeFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
  empty_label?: string;
  id?: string;
}

type Period = "AM" | "PM";
interface Parts {
  hour: number;
  minute: number;
  period: Period;
}

const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);
const PERIODS: Period[] = ["AM", "PM"];
const DEFAULT_PARTS: Parts = { hour: 9, minute: 0, period: "AM" };

function parse_time(value: string): Parts | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minute = Number(match[2]);
  if (hours > 23 || minute > 59) return null;
  return { hour: hours % 12 === 0 ? 12 : hours % 12, minute, period: hours >= 12 ? "PM" : "AM" };
}

function build_time({ hour, minute, period }: Parts): string {
  const hours = (hour % 12) + (period === "PM" ? 12 : 0);
  return `${String(hours).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function TimeField({ label, value, onChange, error, hint, disabled, empty_label = "", id }: TimeFieldProps) {
  const generated_id = useId();
  const input_id = id ?? generated_id;
  const [open, set_open] = useState(false);
  const control = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const parts = parse_time(value);
  const current = parts ?? DEFAULT_PARTS;
  const minutes = parts && !MINUTES.includes(parts.minute) ? [...MINUTES, parts.minute].sort((a, b) => a - b) : MINUTES;

  const close = (restore_focus: boolean) => {
    set_open(false);
    if (restore_focus) input.current?.focus();
  };

  const open_picker = () => {
    if (disabled) return;
    set_open(true);
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus());
  };

  const toggle = () => (open ? close(false) : open_picker());
  const choose = (next: Partial<Parts>) => onChange(build_time({ ...current, ...next }));

  const on_input_key = (event: KeyboardEvent) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault();
      open_picker();
    }
    if ((event.key === "Backspace" || event.key === "Delete") && value && !disabled) onChange("");
  };

  const on_panel_key = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const column = (event.target as HTMLElement).closest('[role="group"]');
    if (!column) return;
    const items = Array.from(column.querySelectorAll<HTMLElement>("button"));
    const index = items.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    items[(index + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
  };

  const column = (title: string, items: { key: string | number; text: string; on: boolean; pick: () => void }[]) => (
    <div className="time_column" role="group" aria-label={title}>
      <span className="time_column_title">{title}</span>
      <div className="time_options">
        {items.map((item) => (
          <button key={item.key} type="button" className={`time_option${item.on ? " time_selected" : ""}`} aria-pressed={item.on} onClick={item.pick}>
            {item.text}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <PickerTrigger
      id={input_id}
      label={label}
      text={value ? format_clock(value) : empty_label}
      icon="clock"
      open={open}
      open_label={`Open Time Picker for ${label}`}
      control={control}
      input={input}
      on_toggle={toggle}
      on_key_down={on_input_key}
      disabled={disabled}
      error={error}
      hint={hint}
    >
      <Popover open={open} anchor={control} label={`Choose ${label}`} on_close={close} on_key_down={on_panel_key} panel_ref={panel} class_name="time_picker">
        <Row justify="between" className="time_columns">
          {column("Hour", HOURS.map((hour) => ({ key: hour, text: String(hour), on: parts?.hour === hour, pick: () => choose({ hour }) })))}
          {column("Minute", minutes.map((minute) => ({ key: minute, text: String(minute).padStart(2, "0"), on: parts?.minute === minute, pick: () => choose({ minute }) })))}
          {column("Period", PERIODS.map((period) => ({ key: period, text: period, on: parts?.period === period, pick: () => choose({ period }) })))}
        </Row>
        <Row justify="between" className="calendar_foot">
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
          <button type="button" className="calendar_link" onClick={() => close(true)}>
            Done
          </button>
        </Row>
      </Popover>
    </PickerTrigger>
  );
}
