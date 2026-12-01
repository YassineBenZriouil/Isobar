import { useEffect, useId, useRef, type InputHTMLAttributes, type Ref } from "react";
import { cn } from "@/lib/cn";
import "./ui.css";

export const fieldLabelClass = "block text-label uppercase text-text-muted mb-3";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Error state: red border, `aria-invalid`, one shake. */
  invalid?: boolean;
  /** Change this (e.g. a submit counter) to replay the shake on each failed submit. */
  shakeKey?: number;
  ref?: Ref<HTMLInputElement>;
}

/** Recessed text input. Focus turns the border full contrast: no glow, no ring. */
export function Input({ invalid = false, shakeKey, className, ref, ...rest }: InputProps) {
  const innerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const element = innerRef.current;
    if (!element || !invalid) return;
    element.classList.remove("ybz-shake");
    // Force a reflow so the animation restarts.
    element.getBoundingClientRect();
    element.classList.add("ybz-shake");
  }, [invalid, shakeKey]);

  return (
    <input
      ref={(element) => {
        innerRef.current = element;
        if (typeof ref === "function") ref(element);
        else if (ref) ref.current = element;
      }}
      aria-invalid={invalid || undefined}
      onAnimationEnd={(event) => {
        event.currentTarget.classList.remove("ybz-shake");
      }}
      className={cn(
        "w-full min-w-0 bg-bg-recessed text-text-primary text-input border border-border-input rounded-control",
        "px-[0.85rem] py-[0.65rem] min-h-control placeholder:text-text-placeholder",
        "outline-none focus:border-focus-ring aria-invalid:border-error-border",
        "transition-colors duration-(--ybz-motion-duration-focus) ease-standard",
        "disabled:text-text-disabled selection:bg-selection-bg selection:text-selection-text",
        className,
      )}
      {...rest}
    />
  );
}

export interface TextFieldProps extends Omit<InputProps, "invalid"> {
  label: string;
  /** Visually hide the label (it stays for screen readers). */
  hideLabel?: boolean;
  /** Error message: says what to do. Sets the error state. */
  error?: string | null;
  /** One line of help below the field. */
  hint?: string;
}

export function TextField({ label, hideLabel = false, error, hint, id, className, ...rest }: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={inputId} className={hideLabel ? "sr-only" : fieldLabelClass}>
        {label}
      </label>
      <Input id={inputId} invalid={Boolean(error)} aria-describedby={describedBy} {...rest} />
      {hint && !error && (
        <p id={hintId} className="mt-2 text-caption text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-2 text-body text-error-text">
          {error}
        </p>
      )}
    </div>
  );
}
