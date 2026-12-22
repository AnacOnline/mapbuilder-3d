import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from "react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";

/** Modal sits centered; drawers slide in from a screen edge. */
export type DialogVariant = "modal" | "drawer-left" | "drawer-right";
export type DialogSize = "sm" | "md" | "lg";
export type DialogTone = "default" | "danger";

const SIZE_CLASS: Record<DialogSize, string> = {
  sm: "dialog--sm",
  md: "dialog--md",
  lg: "dialog--lg",
};

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Small pictogram shown before the title. */
  icon?: ReactNode;
  variant?: DialogVariant;
  size?: DialogSize;
  tone?: DialogTone;
  /** Optional element focused right after the dialog opens. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Allow Esc and backdrop clicks to request closing. */
  dismissible?: boolean;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * One accessible overlay primitive for both centered modals and side drawers.
 *
 * Built on the native <dialog> element, so focus trapping, the inert
 * background, the top-layer backdrop and Esc handling come from the browser.
 * React state stays the source of truth: Esc, backdrop clicks and buttons all
 * ask the host to close, and the effect below syncs `open` onto the element.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  variant = "modal",
  size = "md",
  tone = "default",
  initialFocusRef,
  dismissible = true,
  children,
  footer,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // Sync the controlled `open` prop with the native modal state.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      const preferred = initialFocusRef?.current;
      if (preferred) preferred.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, initialFocusRef]);

  // Make sure an unmounting dialog never leaves the page inert.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  // Prevent the page behind the overlay from scrolling while it is open.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    // The `open` prop owns visibility, so stop the native auto-close and ask
    // the host instead. That keeps Esc, backdrop clicks and buttons identical.
    event.preventDefault();
    if (dismissible) onClose();
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    // The ::backdrop reports clicks with the dialog itself as the target.
    if (dismissible && event.target === event.currentTarget) onClose();
  };

  const classes = [
    "dialog",
    `dialog--${variant}`,
    SIZE_CLASS[size],
    tone === "danger" ? "dialog--danger" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <dialog
      ref={dialogRef}
      className={classes}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
    >
      <div className="dialog__surface">
        <header className="dialog__header">
          {icon ? (
            <span className="dialog__icon" aria-hidden="true">
              {icon}
            </span>
          ) : null}

          <div className="dialog__heading">
            <h2 id={titleId} className="dialog__title">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="dialog__desc">
                {description}
              </p>
            ) : null}
          </div>

          {dismissible ? (
            <IconButton
              label="Close dialog"
              icon={<X size={16} />}
              size="sm"
              className="dialog__close"
              onClick={onClose}
            />
          ) : null}
        </header>

        {children != null ? <div className="dialog__body">{children}</div> : null}

        {footer ? <footer className="dialog__footer">{footer}</footer> : null}
      </div>
    </dialog>
  );
}
