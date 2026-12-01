import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** `error` is the only red chip ("Failed", "Offline"). Status is always in the words too. */
  tone?: "default" | "error";
}

/** Small outlined, non-interactive label. */
export function Badge({ tone = "default", className, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap border rounded-chip px-2 py-0.5 text-caption font-medium tabular-nums",
        tone === "error" ? "border-error-border text-error-text" : "border-border-input text-text-muted",
        className,
      )}
      {...rest}
    />
  );
}
