import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./Button";
import "./ui.css";

export interface DialogProps {
  open: boolean;
  /** Called on Escape, the close button or a click on the scrim. */
  onClose: () => void;
  title: string;
  children?: ReactNode;
  /** Right-aligned footer: Cancel (ghost) then the one primary. */
  footer?: ReactNode;
  /** `alertdialog` for destructive confirms (mark Cancel with `data-autofocus`). */
  role?: "dialog" | "alertdialog";
  className?: string;
}

/**
 * Modal card over the scrim, built on native <dialog> (focus trap, inert background,
 * Escape and focus return come from the platform). Inline states first: use only for a
 * destructive confirm, a short prompt or a form with an explicit commit.
 */
export function Dialog({ open, onClose, title, children, footer, role = "dialog", className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressStartedOnScrim = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      // showModal() focuses the first focusable element (Close). Honour an explicit
      // initial focus instead, e.g. Cancel in a destructive confirm.
      const initial = dialog.querySelector<HTMLElement>("[data-autofocus]");
      initial?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const { body } = document;
    const previous = body.style.overflow;
    body.style.overflow = "hidden";
    return () => {
      body.style.overflow = previous;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      role={role}
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        pressStartedOnScrim.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Close only when both press and release happen on the scrim.
        if (pressStartedOnScrim.current && event.target === event.currentTarget) onClose();
        pressStartedOnScrim.current = false;
      }}
      className={cn(
        "ybz-dialog m-auto w-[400px] max-w-[calc(100%-32px)] max-h-[calc(100%-32px)] overflow-auto",
        "bg-surface-card text-text-primary border border-border-subtle rounded-card p-0",
        className,
      )}
    >
      <div className="p-6">
      <div className="flex items-start justify-between gap-4 mb-6">
        <h2 id={titleId} className="text-heading text-text-primary">
          {title}
        </h2>
        <IconButton
          label="Close"
          bordered
          icon={<X aria-hidden="true" size={16} strokeWidth={1.75} />}
          onClick={onClose}
        />
      </div>
      {children}
      {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </dialog>
  );
}
