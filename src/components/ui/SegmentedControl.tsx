export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
  /** Optional second line for a short benefit or pixel count. */
  hint?: string;
}

interface SegmentedControlProps<T extends string | number> {
  /** Accessible name for the group (also shown visually by the host). */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Compact multi-choice picker rendered as pressed buttons. Built on ordinary
 * buttons with `aria-pressed`, so keyboard focus and screen readers work with
 * no roving tabindex or arrow-key code.
 */
export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={["segmented", className].filter(Boolean).join(" ")}
      role="group"
      aria-label={label}
    >
      {options.map((option) => {
        const isActive = option.value === value;

        return (
          <button
            key={String(option.value)}
            type="button"
            className={`segmented__option${isActive ? " is-active" : ""}`}
            aria-pressed={isActive}
            disabled={disabled}
            onClick={() => onChange(option.value)}
          >
            <span className="segmented__label">{option.label}</span>
            {option.hint ? (
              <span className="segmented__hint">{option.hint}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
