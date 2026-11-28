import { useEffect, useState } from "react";
import { DateField } from "./date_field";
import { Row } from "./row";
import { TimeField } from "./time_field";

interface DateTimeFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
}

function split(value: string): { date: string; time: string } {
  const [date = "", time = ""] = value.split("T");
  return { date, time: time.slice(0, 5) };
}

export function DateTimeField({ label, value, onChange, error, min, max, disabled }: DateTimeFieldProps) {
  const [parts, set_parts] = useState(() => split(value));

  useEffect(() => {
    set_parts((old) => {
      const next = split(value);
      return value === "" && (old.date || old.time) && !(old.date && old.time) ? old : next;
    });
  }, [value]);

  const update = (next: { date: string; time: string }) => {
    set_parts(next);
    onChange(next.date && next.time ? `${next.date}T${next.time}` : "");
  };

  return (
    <Row justify="between" className="date_time_field">
      <DateField label={`${label} Date`} value={parts.date} onChange={(date) => update({ ...parts, date })} min={min} max={max} error={error} disabled={disabled} />
      <TimeField label={`${label} Time`} value={parts.time} onChange={(time) => update({ ...parts, time })} disabled={disabled} />
    </Row>
  );
}
