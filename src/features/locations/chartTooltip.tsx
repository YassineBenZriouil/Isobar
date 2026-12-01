import type { TooltipProps } from "recharts";
import { ChartTooltipContent, type ChartTooltipFormatters } from "@/components/charts";

/**
 * Line-chart tooltip props. Same as `chartTooltipProps` from `@/components/charts`, whose return
 * type cannot be spread onto `<Tooltip>` with the installed Recharts (narrower formatter generics).
 */
export function lineTooltipProps(formatters: ChartTooltipFormatters): TooltipProps {
  return {
    isAnimationActive: false,
    cursor: { style: { stroke: "var(--ybz-color-border-input)", strokeWidth: 1 } },
    content: ({ active, label, payload }) => (
      <ChartTooltipContent active={active} label={label} payload={payload} {...formatters} />
    ),
  };
}
