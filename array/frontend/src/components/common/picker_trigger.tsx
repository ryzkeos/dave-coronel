import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { Icon, type IconName } from "./icon";

interface PickerTriggerProps {
  id: string;
  label: string;
  text: string;
  icon: IconName;
  open: boolean;
  open_label: string;
  control: RefObject<HTMLDivElement | null>;
  input: RefObject<HTMLInputElement | null>;
  on_toggle: () => void;
  on_key_down: (event: KeyboardEvent) => void;
  disabled?: boolean;
  error?: string;
  hint?: string;
  children?: ReactNode;
}

export function PickerTrigger({ id, label, text, icon, open, open_label, control, input, on_toggle, on_key_down, disabled, error, hint, children }: PickerTriggerProps) {
  const error_id = `${id}_error`;
  const hint_id = `${id}_hint`;
  const described_by = [error ? error_id : "", hint ? hint_id : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <div className={`field_control${error ? " field_has_error" : ""}`} ref={control}>
        <input
          ref={input}
          id={id}
          type="text"
          readOnly
          disabled={disabled}
          placeholder=" "
          value={text}
          className="field_input field_input_has_icon field_date_input"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={error ? true : undefined}
          aria-describedby={described_by}
          onClick={on_toggle}
          onKeyDown={on_key_down}
        />
        <label htmlFor={id} className="field_label">
          {label}
        </label>
        <button type="button" className="field_icon_button" aria-label={open_label} title={open_label} tabIndex={-1} disabled={disabled} onClick={on_toggle}>
          <Icon name={icon} />
        </button>
      </div>
      {error ? (
        <p id={error_id} className="field_message field_error">
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </p>
      ) : null}
      {hint ? (
        <p id={hint_id} className="field_message field_hint">
          {hint}
        </p>
      ) : null}
      {children}
    </div>
  );
}
