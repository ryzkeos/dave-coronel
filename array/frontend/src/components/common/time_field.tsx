import { useMemo } from "react";
import { format_clock } from "../../shared/utils/date_utils";
import { SelectField } from "./select_field";

interface TimeFieldProps {
  label: string;
  /** "09:30", or "" for an all day task */
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * picks a time of day from a list in 15 minute steps, with "All Day" first. it uses our select
 * (custom chevron), so no browser time picker is shown. a time that is not on the list, such
 * as one set through the api, is added so it is never lost.
 */
export function TimeField({ label, value, onChange, error }: TimeFieldProps) {
  const options = useMemo(() => {
    const list = [{ value: "", label: "All Day" }];
    for (let minutes = 0; minutes < 24 * 60; minutes += 15) {
      const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      list.push({ value: time, label: format_clock(time) });
    }
    if (value && !list.some((option) => option.value === value)) list.push({ value, label: format_clock(value) });
    return list;
  }, [value]);
  return <SelectField label={label} options={options} value={value} onChange={(event) => onChange(event.target.value)} error={error} />;
}
