import { Icon, type IconName } from './icon';

interface PickOption {
  value: string;
  label: string;
}

interface PickButtonProps {
  label: string;
  value: string;
  options: PickOption[];
  on_change: (value: string) => void;
  icon?: IconName;
  compact?: boolean;
}

export function PickButton({ label, value, options, on_change, icon = 'filter', compact = false }: PickButtonProps) {
  const current = options.find((option) => option.value === value) ?? options[0];
  return (
    <div className={`btn pick_button${compact ? ' pick_compact' : ''}${compact && current !== options[0] ? ' pick_active' : ''}`} title={`${label}: ${current?.label ?? ''}`}>
      <Icon name={icon} />
      <span className="pick_value">{current?.label}</span>
      <select aria-label={label} value={value} onChange={(event) => on_change(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
