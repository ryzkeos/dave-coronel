import { useId, type TextareaHTMLAttributes } from "react";
import { Icon } from "./icon";

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "placeholder"> {
  label: string;
  error?: string;
}

/** a multi line input with the same floating label as TextField. */
export function TextAreaField({ label, error, id, className, rows = 3, ...rest }: TextAreaFieldProps) {
  const generated_id = useId();
  const area_id = id ?? generated_id;
  const error_id = `${area_id}_error`;
  return (
    <div className="field">
      <div className={`field_control${error ? " field_has_error" : ""}`}>
        <textarea
          {...rest}
          id={area_id}
          rows={rows}
          placeholder=" "
          className={`field_input field_textarea ${className ?? ""}`.trim()}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? error_id : undefined}
        />
        <label htmlFor={area_id} className="field_label">
          {label}
        </label>
      </div>
      {error ? (
        <p id={error_id} className="field_message field_error">
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
