import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** 16px outline icon left of the label. */
  icon?: ReactNode;
}

/** The one filled primary action per context. */
export function Button({ icon, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap",
        "bg-action-bg text-action-text text-button rounded-control px-[1.1rem] py-[0.65rem] min-h-touch-target md:min-h-control",
        "transition-opacity duration-(--ybz-motion-duration-hover) ease-standard",
        "enabled:hover:opacity-85 enabled:active:opacity-65",
        "disabled:opacity-40 disabled:cursor-default",
        focusRing,
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export interface GhostButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: ReactNode;
  /** Toggled state; sets `aria-pressed`. Leave undefined for a plain action. */
  active?: boolean;
  /** Borderless variant for chrome and toolbars. */
  borderless?: boolean;
}

/** Secondary action: outlined (or borderless), muted label. */
export function GhostButton({
  icon,
  active,
  borderless = false,
  className,
  children,
  type = "button",
  ...rest
}: GhostButtonProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap",
        "text-button-ghost px-3 py-[0.55rem] min-h-touch-target md:min-h-0",
        "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
        "border",
        borderless ? "rounded-chip" : "rounded-tab",
        active
          ? cn("bg-state-active text-text-primary", borderless ? "border-transparent" : "border-text-primary")
          : cn(
              "text-text-muted enabled:hover:text-text-primary enabled:active:bg-state-active",
              borderless
                ? "border-transparent enabled:hover:bg-state-hover"
                : "border-border-input enabled:hover:border-text-primary",
            ),
        "disabled:opacity-40 disabled:cursor-default",
        focusRing,
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name and tooltip. Required: the icon alone names nothing. */
  label: string;
  icon: ReactNode;
  active?: boolean;
  /** Bordered ghost (default: borderless, for chrome). */
  bordered?: boolean;
}

/** Square icon-only button: 32px on desktop, 44px touch target on phones. */
export function IconButton({
  label,
  icon,
  active,
  bordered = false,
  className,
  type = "button",
  title,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-center justify-center size-touch-target md:size-8",
        "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
        "border rounded-tab",
        active
          ? cn("bg-state-active text-text-primary", bordered ? "border-text-primary" : "border-transparent")
          : cn(
              "text-text-muted enabled:hover:text-text-primary enabled:active:bg-state-active",
              bordered
                ? "border-border-input enabled:hover:border-text-primary"
                : "border-transparent enabled:hover:bg-state-hover",
            ),
        "disabled:opacity-40 disabled:cursor-default",
        focusRing,
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
}

export type DangerButtonProps = Omit<GhostButtonProps, "active" | "borderless">;

/**
 * Destructive action: outlined in error red, never filled (YBZ destructive-actions
 * pattern). Disabled drops the red edge for the disabled tokens, since a dimmed red edge
 * still reads as an error.
 */
export function DangerButton({ icon, className, children, type = "button", ...rest }: DangerButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap",
        "text-button-ghost px-3 py-[0.55rem] min-h-touch-target md:min-h-0 rounded-tab border",
        "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
        "enabled:border-error-border enabled:text-text-primary enabled:hover:bg-state-hover enabled:active:bg-state-active",
        "disabled:border-border-input disabled:text-text-disabled disabled:cursor-default",
        focusRing,
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
