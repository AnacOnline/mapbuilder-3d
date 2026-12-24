import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "accent" | "teal" | "moss";

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: ReactNode;
  className?: string;
}

/** Small pill label used for status, categories and metadata. */
export function Badge({
  children,
  tone = "neutral",
  icon,
  className,
}: BadgeProps) {
  return (
    <span
      className={["badge", `badge--${tone}`, className].filter(Boolean).join(" ")}
    >
      {icon ? (
        <span className="badge__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </span>
  );
}
