import { cloneElement, useId, type ReactElement } from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/lib/cn";

/** The one prop ChartFrame sets on its chart. Every Recharts chart accepts it. */
interface AccessibleChartProps {
  accessibilityLayer?: boolean;
}

export interface ChartFrameProps {
  /** One-sentence text alternative read by screen readers, e.g. "Temperature rises from 4° to 11° by 15:00". */
  summary: string;
  /** Chart height in px. */
  height?: number;
  /** A single Recharts chart element; the frame sizes it to the container width. */
  children: ReactElement<AccessibleChartProps>;
  className?: string;
}

/**
 * Sizes a chart responsively and gives it a visually hidden text summary, which names the
 * figure. The drawing itself is hidden from assistive tech and is not a tab stop: Recharts'
 * keyboard layer is turned off here (it makes the SVG a focusable `role="application"`
 * named by its concatenated tick labels), so the summary is the chart's only reading.
 */
export function ChartFrame({ summary, height = 200, children, className }: ChartFrameProps) {
  const captionId = useId();
  return (
    <figure aria-labelledby={captionId} className={cn("m-0 min-w-0 text-text-primary", className)}>
      <figcaption id={captionId} className="sr-only">{summary}</figcaption>
      <div style={{ height }} className="w-full min-w-0" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          {cloneElement(children, { accessibilityLayer: false })}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
