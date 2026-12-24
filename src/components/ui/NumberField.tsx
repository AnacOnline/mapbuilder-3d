import { useId, useState, type KeyboardEvent } from "react";

interface NumberFieldProps {
  /** Visible short label (for example "X" or "Width"). */
  label: string;
  /** Longer accessible name when the visible label is a single letter. */
  ariaLabel?: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  /** Digits kept after the decimal point. */
  precision?: number;
  disabled?: boolean;
  className?: string;
}

function formatNumber(value: number, precision: number): string {
  return String(Number(value.toFixed(precision)));
}

/**
 * Numeric input with a local text draft. The draft lets people type intermediate
 * states like "-" or "1." without the controlled value snapping back, while
 * valid numbers are forwarded immediately so the viewport updates live.
 */
export function NumberField({
  label,
  ariaLabel,
  value,
  onChange,
  step = 0.1,
  min,
  max,
  precision = 2,
  disabled = false,
  className,
}: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const displayed = draft ?? formatNumber(value, precision);

  const normalize = (raw: number): number => {
    let next = raw;
    if (min !== undefined) next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    return Number(next.toFixed(precision));
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed)) return;
    if (min !== undefined && parsed < min) return;
    if (max !== undefined && parsed > max) return;

    const next = normalize(parsed);
    if (next !== value) onChange(next);
  };

  const commit = (raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (Number.isFinite(parsed)) {
      const next = normalize(parsed);
      if (next !== value) onChange(next);
    }
    setDraft(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      setDraft(null);
    }
  };

  return (
    <div className={["number-field", className].filter(Boolean).join(" ")}>
      <label className="number-field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="number-field__input"
        type="number"
        inputMode="decimal"
        value={displayed}
        step={step}
        min={min}
        max={max}
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
