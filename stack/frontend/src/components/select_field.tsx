import { ChevronDownIcon } from './icons';

interface SelectFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  on_change: (value: string) => void;
  error?: string;
  required?: boolean;
  error_id?: string;
  autofocus?: boolean;
}

export function SelectField({ id, name, label, value, options, on_change, error, required, error_id, autofocus }: SelectFieldProps) {
  const class_names = ['field', 'field_select'];
  if (error) class_names.push('field_has_error');
  return (
    <div className={class_names.join(' ')}>
      <select
        id={id}
        name={name}
        value={value}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? error_id : undefined}
        data-autofocus={autofocus ? '' : undefined}
        onChange={(event) => on_change(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <label htmlFor={id}>
        {label}
        {required ? ' *' : ''}
      </label>
      <ChevronDownIcon className="field_chevron" />
      {error && (
        <p id={error_id} className="field_error">
          {error}
        </p>
      )}
    </div>
  );
}
