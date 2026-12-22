import type { ComponentPropsWithRef, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface CommonButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
}

type ButtonProps = CommonButtonProps &
  Omit<ComponentPropsWithRef<"button">, "children" | "className">;

type ButtonLinkProps = CommonButtonProps &
  Omit<LinkProps, "children" | "className" | "to"> & {
    to: string;
  };

function getButtonClassName(
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
) {
  return ["btn", `btn--${variant}`, `btn--${size}`, className]
    .filter(Boolean)
    .join(" ");
}

function ButtonContent({
  iconLeft,
  iconRight,
  children,
}: Pick<CommonButtonProps, "iconLeft" | "iconRight" | "children">) {
  return (
    <>
      {iconLeft ? (
        <span className="btn__icon" aria-hidden="true">
          {iconLeft}
        </span>
      ) : null}
      {children}
      {iconRight ? (
        <span className="btn__icon btn__icon--shift" aria-hidden="true">
          {iconRight}
        </span>
      ) : null}
    </>
  );
}

/** Standard action button. Use ButtonLink when the action navigates to a route. */
export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  iconLeft,
  iconRight,
  type = "button",
  ref,
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={getButtonClassName(variant, size, className)}
      {...buttonProps}
    >
      <ButtonContent iconLeft={iconLeft} iconRight={iconRight}>
        {children}
      </ButtonContent>
    </button>
  );
}

/** Router link that looks like a button. */
export function ButtonLink({
  children,
  variant = "primary",
  size = "md",
  className,
  iconLeft,
  iconRight,
  ...linkProps
}: ButtonLinkProps) {
  return (
    <Link className={getButtonClassName(variant, size, className)} {...linkProps}>
      <ButtonContent iconLeft={iconLeft} iconRight={iconRight}>
        {children}
      </ButtonContent>
    </Link>
  );
}
