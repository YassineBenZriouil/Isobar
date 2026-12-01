import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatCompassDirection, formatCompassName, NOT_AVAILABLE, NOT_AVAILABLE_TEXT } from "@/lib/format";
import { ICON_SIZES, type IconSize } from "./conditionIcons";

export interface WindDirectionProps {
  /** Meteorological degrees: where the wind comes FROM (0 = north). */
  degrees: number | null;
  size?: IconSize;
  /** Show the compass abbreviation ("NW") next to the arrow. */
  showLabel?: boolean;
  className?: string;
}

/**
 * Arrow pointing where the wind blows TO (from + 180°). Screen readers hear
 * "from northwest".
 */
export function WindDirection({ degrees, size = "md", showLabel = false, className }: WindDirectionProps) {
  if (degrees === null || !Number.isFinite(degrees)) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <span aria-hidden="true">{NOT_AVAILABLE}</span>
        <span className="sr-only">Wind direction {NOT_AVAILABLE_TEXT}</span>
      </span>
    );
  }
  const towards = (degrees + 180) % 360;
  return (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", className)}>
      <ArrowUp
        aria-hidden="true"
        focusable="false"
        size={ICON_SIZES[size]}
        strokeWidth={1.75}
        style={{ transform: `rotate(${towards}deg)` }}
        data-testid="wind-arrow"
      />
      {showLabel && <span aria-hidden="true">{formatCompassDirection(degrees)}</span>}
      <span className="sr-only">from {formatCompassName(degrees)}</span>
    </span>
  );
}
