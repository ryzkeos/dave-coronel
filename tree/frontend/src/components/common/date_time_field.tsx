"use client";

import { format_text } from "@/shared/utils/format_text";
import { join_datetime, split_datetime, to_date_value, today_parts } from "@/shared/utils/date_utils";
import { DateField } from "./date_field";
import { Row } from "./row";
import { TimeField } from "./time_field";
import fields from "./text_field.module.css";

interface DateTimeFieldProps {
  label: string;
  value: string;
  on_change: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

export function DateTimeField({ label, value, on_change, error, disabled = false }: DateTimeFieldProps) {
  const { date, time } = split_datetime(value);
  return (
    <div className={fields.root}>
      <Row justify="between">
        <DateField
          label={`${label} Date`}
          value={date}
          show_slot={false}
          invalid={!!error}
          disabled={disabled}
          on_change={(next) => on_change(next ? join_datetime(next, time || "00:00") : "")}
        />
        <TimeField
          label={`${label} Time`}
          value={time}
          show_slot={false}
          invalid={!!error}
          disabled={disabled}
          on_change={(next) => {
            if (next) on_change(join_datetime(date || to_date_value(today_parts()), next));
            else on_change(date ? join_datetime(date, "00:00") : "");
          }}
        />
      </Row>
      <div className={fields.error_slot}>{error ? format_text(error) : null}</div>
    </div>
  );
}
