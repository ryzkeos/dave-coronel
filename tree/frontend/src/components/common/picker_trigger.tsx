import { useId, type MouseEventHandler, type Ref } from "react";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import { Icon, type IconName } from "./icon";
import fields from "./text_field.module.css";
import styles from "./picker_trigger.module.css";

interface PickerTriggerProps {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  display: string;
  open: boolean;
  icon: IconName;
  disabled?: boolean;
  invalid?: boolean;
  on_click: MouseEventHandler<HTMLButtonElement>;
}

export function PickerTrigger({ ref, label, display, open, icon, disabled, invalid, on_click }: PickerTriggerProps) {
  const id = useId();
  return (
    <div className={cx(fields.box, fields.has_trailing)}>
      <button
        ref={ref}
        id={id}
        type="button"
        className={cx(fields.control, styles.trigger)}
        data-float={display || open ? "true" : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={on_click}
      >
        <span className={styles.value}>{display}</span>
      </button>
      <label className={fields.label} htmlFor={id}>
        {format_text(label)}
      </label>
      <span className={fields.static_icon}>
        <Icon name={icon} size={18} />
      </span>
    </div>
  );
}
