import type { ReactElement } from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/lib/cn";

export interface ChartFrameProps {
  /** One-sentence text alternative read by screen readers, e.g. "Temperature rises from 4° to 11° by 15:00". */
  summary: string;
  /** Chart height in px. */
  height?: number;
  /** A single Recharts chart element; the frame sizes it to the container width. */
  children: ReactElement;
  className?: string;
}

/** Sizes a chart responsively and gives it a visually hidden text summary. */
export function ChartFrame({ summary, height = 200, children, className }: ChartFrameProps) {
  return (
    <figure className={cn("m-0 min-w-0 text-text-primary", className)}>
      <figcaption className="sr-only">{summary}</figcaption>
      <div style={{ height }} className="w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
