import { useId } from "react";

interface ToggleSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * Labelled on/off switch. Built on a real checkbox so keyboard and screen
 * reader support come for free.
 */
export function ToggleSwitch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: ToggleSwitchProps) {
  const labelId = useId();

  return (
    <label className={`toggle-field${disabled ? " is-disabled" : ""}`}>
      <span className="toggle-field__copy">
        <span id={labelId} className="toggle-field__label">
          {label}
        </span>
        {description ? (
          <span className="toggle-field__desc">{description}</span>
        ) : null}
      </span>

      <span className="toggle-switch">
        <input
          className="toggle-switch__input"
          type="checkbox"
          role="switch"
          aria-checked={checked}
          aria-labelledby={labelId}
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="toggle-switch__track" aria-hidden="true">
          <span className="toggle-switch__thumb" />
        </span>
      </span>
    </label>
  );
}
