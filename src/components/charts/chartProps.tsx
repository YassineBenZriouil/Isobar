import type {
  CartesianGridProps,
  LineProps,
  TooltipContentProps,
  XAxisProps,
  YAxisProps,
} from "recharts";
import { ChartTooltipContent, type ChartTooltipFormatters } from "./ChartTooltipContent";
import { SeriesMarker } from "./SeriesMarker";
import { SERIES_STYLES, seriesStrokeWidth, type SeriesIndex } from "./series";

const tickStyle = {
  fill: "var(--ybz-color-text-muted)",
  fontSize: "var(--ybz-type-caption-size)",
  fontVariantNumeric: "tabular-nums",
};

/** Caption-size muted ticks, tabular figures, no axis or tick lines. */
export const xAxisProps: Partial<XAxisProps> = {
  tick: { style: tickStyle },
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  minTickGap: 16,
};

export const yAxisProps: Partial<YAxisProps> = {
  tick: { style: tickStyle },
  tickLine: false,
  axisLine: false,
  tickMargin: 4,
  width: 40,
};

/** Horizontal 1px gridlines in border-subtle. */
export const gridProps: Partial<CartesianGridProps> = {
  vertical: false,
  strokeWidth: 1,
  style: { stroke: "var(--ybz-color-border-subtle)" },
};

/** Props for a Recharts <Line> drawing series `index`. Spread them, then add `dataKey`. */
export function seriesLineProps(
  index: SeriesIndex,
  { highlight = false, markers = false }: { highlight?: boolean; markers?: boolean } = {},
): Partial<LineProps> {
  const style = SERIES_STYLES[index];
  return {
    className: style.colorClass,
    stroke: "currentColor",
    strokeWidth: seriesStrokeWidth(highlight),
    strokeDasharray: style.strokeDasharray,
    strokeLinecap: style.strokeLinecap,
    type: "monotone",
    connectNulls: false,
    isAnimationActive: false,
    dot: markers ? (props) => <SeriesMarker key={props.index} shape={style.marker} cx={props.cx} cy={props.cy} r={2.5} /> : false,
    activeDot: (props) => <SeriesMarker shape={style.marker} cx={props.cx} cy={props.cy} r={4} />,
  };
}

/** Tooltip with token-styled content. `kind` picks the hover cursor for lines or bars. */
export function chartTooltipProps(
  formatters: ChartTooltipFormatters = {},
  kind: "line" | "bar" = "line",
) {
  return {
    isAnimationActive: false,
    cursor:
      kind === "line"
        ? { style: { stroke: "var(--ybz-color-border-input)", strokeWidth: 1 } }
        : { style: { fill: "var(--ybz-color-state-hover)" } },
    // Recharts' default value/name types, so the result spreads onto <Tooltip> directly.
    content: (props: TooltipContentProps) => (
      <ChartTooltipContent active={props.active} label={props.label} payload={props.payload} {...formatters} />
    ),
  };
}
