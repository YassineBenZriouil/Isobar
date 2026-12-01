import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { NOT_AVAILABLE, NOT_AVAILABLE_TEXT } from "@/lib/format";

/** Renders a formatted value; the "—" placeholder is read as "not available". */
export function DisplayValue({ value }: { value: ReactNode }) {
  if (value === NOT_AVAILABLE) {
    return (
      <>
        <span aria-hidden="true">{NOT_AVAILABLE}</span>
        <span className="sr-only">{NOT_AVAILABLE_TEXT}</span>
      </>
    );
  }
  return <>{value}</>;
}

export interface DataRowProps {
  label: ReactNode;
  value: ReactNode;
  /** The one value the card exists for: large and bold. One per card. */
  highlight?: boolean;
  className?: string;
}

/** Label left in muted grey, value right in tabular figures. */
export function DataRow({ label, value, highlight = false, className }: DataRowProps) {
  const missing = value === NOT_AVAILABLE;
  return (
    <div className={cn("flex items-center justify-between gap-3 min-w-0", className)}>
      <span className={cn("text-body", highlight ? "font-medium text-text-secondary" : "text-text-muted")}>
        {label}
      </span>
      <span
        className={cn(
          "text-right tabular-nums break-words min-w-0",
          highlight ? "text-display-mobile md:text-display text-text-primary" : "text-value",
          !highlight && (missing ? "text-text-muted" : "text-text-secondary"),
        )}
      >
        <DisplayValue value={value} />
      </span>
    </div>
  );
}
