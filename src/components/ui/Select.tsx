import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { fieldLabelClass } from "./TextField";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hideLabel?: boolean;
  children: ReactNode;
}

/**
 * Native select styled as a field; the OS picker is the accessible one. Below 768px it
 * uses the 1rem input role (iOS zooms on focus under 16px) and a 44px touch height; from
 * 768px up, the spec's select size (0.875rem, the button size) and the 40px control height.
 */
export function Select({ label, hideLabel = false, id, className, children, ...rest }: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={selectId} className={hideLabel ? "sr-only" : fieldLabelClass}>
        {label}
      </label>
      <select
        id={selectId}
        className={cn(
          "w-full bg-bg-recessed text-text-primary text-input md:text-(length:--ybz-type-button-size) border border-border-input rounded-control",
          "px-3 py-[0.65rem] min-h-touch-target md:min-h-control cursor-pointer outline-none focus:border-focus-ring",
          "aria-invalid:border-error-border disabled:text-text-disabled disabled:cursor-default",
          "transition-colors duration-(--ybz-motion-duration-focus) ease-standard",
        )}
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}
