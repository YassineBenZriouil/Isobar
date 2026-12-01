import { cn } from "@/lib/cn";
import { NOT_AVAILABLE, NOT_AVAILABLE_TEXT } from "@/lib/format";

export interface MeterProps {
  /** Visible label and accessible name. */
  label: string;
  value: number | null;
  min?: number;
  max: number;
  /** Text read out and shown on the right, e.g. "42 · Fair". Defaults to the number. */
  valueText?: string;
  /** Hide the label row (the name is still announced). */
  hideLabel?: boolean;
  /** Red fill: only for a value the user must act on, always with words in `valueText`. */
  tone?: "default" | "error";
  className?: string;
}

/** A measured value on a known scale (AQI, UV): grey fill length on a pill track. */
export function Meter({ label, value, min = 0, max, valueText, hideLabel = false, tone = "default", className }: MeterProps) {
  const range = max - min;
  const ratio = value === null || range <= 0 ? 0 : Math.min(1, Math.max(0, (value - min) / range));
  const text = value === null ? NOT_AVAILABLE : (valueText ?? String(value));
  return (
    <div className={cn("min-w-0", className)}>
      {!hideLabel && (
        <div className="flex justify-between gap-3 mb-1.5 text-[0.72rem] font-medium text-text-muted tabular-nums" aria-hidden="true">
          <span>{label}</span>
          <span>{text}</span>
        </div>
      )}
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value === null ? NOT_AVAILABLE_TEXT : (valueText ?? String(value))}
        className="relative h-1.5 w-full overflow-hidden bg-surface-chrome border border-border-subtle rounded-pill"
      >
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-pill transition-[width] duration-(--ybz-motion-duration-layout) ease-enter",
            tone === "error" ? "bg-error-border" : "bg-text-primary",
          )}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}
