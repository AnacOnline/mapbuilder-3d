import type { ButtonHTMLAttributes, ReactNode } from "react";

interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name for screen readers. */
  label: string;
  icon: ReactNode;
  /** Set for toggle buttons so assistive tech announces pressed state. */
  pressed?: boolean;
  /** Visual highlight, independent of pressed state. */
  active?: boolean;
  size?: "sm" | "md";
}

/** Square icon-only button used in toolbars, panel headers and viewports. */
export function IconButton({
  label,
  icon,
  pressed,
  active = false,
  size = "md",
  className,
  type = "button",
  title,
  ...buttonProps
}: IconButtonProps) {
  const classes = [
    "icon-btn",
    `icon-btn--${size}`,
    active ? "is-active" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      aria-label={label}
      aria-pressed={pressed}
      title={title ?? label}
      {...buttonProps}
    >
      {icon}
    </button>
  );
}
