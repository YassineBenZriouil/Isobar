import type { TooltipContentProps, TooltipPayloadEntry } from "recharts";

export interface ChartTooltipFormatters {
  formatLabel?: (label: string | number) => string;
  formatValue?: (value: number | string, entry: TooltipPayloadEntry) => string;
}

export type ChartTooltipContentProps = Partial<TooltipContentProps<number | string, string>> &
  ChartTooltipFormatters;

/** Tooltip box: chrome surface, input-grey edge, caption text, tabular figures. */
export function ChartTooltipContent({ active, payload, label, formatLabel, formatValue }: ChartTooltipContentProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-surface-chrome border border-border-input rounded-chip px-2 py-1.5 text-caption tabular-nums">
      {label !== undefined && (
        <p className="text-text-muted">{formatLabel ? formatLabel(label) : String(label)}</p>
      )}
      <ul className="flex flex-col gap-0.5">
        {payload.map((entry, index) => {
          const value = entry.value;
          if (typeof value !== "number" && typeof value !== "string") return null;
          return (
            <li key={`${String(entry.name)}-${index}`} className="flex justify-between gap-3">
              {entry.name !== undefined && <span className="text-text-muted">{String(entry.name)}</span>}
              <span className="text-text-primary">{formatValue ? formatValue(value, entry) : String(value)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
