import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import {
  ChartFrame,
  ChartTooltipContent,
  type ChartTooltipFormatters,
  gridProps,
  SERIES_STYLES,
  seriesLineProps,
  xAxisProps,
  yAxisProps,
} from "@/components/charts";
import { formatHour, formatTime } from "@/lib/format";
import { convertTemperature, UNIT_SYMBOLS } from "@/lib/units";
import type { HourlyPoint } from "@/services/weather/models";
import type { Preferences } from "@/stores/preferences";
import type { SunEvent } from "./forecastMath";
import { hourlySummary } from "./summary";

export interface HourlyChartProps {
  points: readonly HourlyPoint[];
  sunEvents: readonly SunEvent[];
  timezone: string;
  preferences: Preferences;
}

interface Row {
  time: number;
  temperature: number | null;
  feelsLike: number | null;
  precipitationProbability: number | null;
}

/** Wide enough for "100%"; both charts share it so their x scales line up. */
const Y_AXIS_WIDTH = 48;
const MARGIN = { top: 20, right: 8, bottom: 0, left: 0 };
const PRECIP_MARGIN = { top: 4, right: 8, bottom: 0, left: 0 };

const sunLabelStyle = {
  fill: "var(--ybz-color-text-muted)",
  fontSize: "var(--ybz-type-caption-size)",
  fontVariantNumeric: "tabular-nums",
  // A card-coloured halo keeps the label legible where it crosses a line.
  stroke: "var(--ybz-color-surface-card)",
  strokeWidth: 4,
  paintOrder: "stroke",
};

/**
 * Tooltip props for Recharts' default value types. The foundation's `chartTooltipProps` is typed
 * for `TooltipProps<number | string, string>`, which `<Tooltip>` does not accept under Recharts 3.
 */
function tooltipProps(formatters: ChartTooltipFormatters, kind: "line" | "bar") {
  return {
    isAnimationActive: false,
    cursor:
      kind === "line"
        ? { style: { stroke: "var(--ybz-color-border-input)", strokeWidth: 1 } }
        : { style: { fill: "var(--ybz-color-state-hover)" } },
    content: (props: TooltipContentProps) => (
      <ChartTooltipContent active={props.active} label={props.label} payload={props.payload} {...formatters} />
    ),
  };
}

/** A tick every 3 hours for 12 h, 6 for 24 h, 12 for 48 h. */
function tickTimes(points: readonly HourlyPoint[]): number[] {
  const step = points.length <= 12 ? 3 : points.length <= 24 ? 6 : 12;
  return points.filter((_, index) => index % step === 0).map((point) => point.time);
}

function LegendSwatch({ index, label }: { index: 0 | 1 | 2; label: string }) {
  const style = SERIES_STYLES[index];
  return (
    <span className="inline-flex items-center gap-2">
      <svg aria-hidden="true" width="16" height="8" className={style.colorClass}>
        {index === 2 ? (
          <rect x="6" y="0" width="4" height="8" rx="1" style={{ fill: "currentColor" }} />
        ) : (
          <line
            x1="0"
            y1="4"
            x2="16"
            y2="4"
            strokeWidth={index === 0 ? 2 : 1.5}
            strokeDasharray={style.strokeDasharray}
            strokeLinecap={style.strokeLinecap}
            style={{ stroke: "currentColor" }}
          />
        )}
      </svg>
      {label}
    </span>
  );
}

/**
 * Temperature (solid, strongest ink) and feels-like (dashed, secondary grey) on one chart,
 * the chance of precipitation as thin bars on a small chart beneath it with the same
 * x scale. Sunrise and sunset are marked with labelled reference lines.
 */
export function HourlyChart({ points, sunEvents, timezone, preferences }: HourlyChartProps) {
  const unit = preferences.temperatureUnit;
  const rows: Row[] = points.map((point) => ({
    time: point.time,
    temperature: convertTemperature(point.temperature, unit),
    feelsLike: convertTemperature(point.apparentTemperature, unit),
    precipitationProbability: point.precipitationProbability,
  }));
  const first = points[0]?.time ?? 0;
  const last = points[points.length - 1]?.time ?? first;
  const ticks = tickTimes(points);
  const formatTick = (value: unknown) => (typeof value === "number" ? formatHour(value, timezone, preferences) : "");
  const formatLabel = (value: string | number) =>
    typeof value === "number" ? formatTime(value, timezone, preferences) : value;
  const xAxis = {
    ...xAxisProps,
    dataKey: "time",
    type: "number" as const,
    domain: [first, last],
    ticks,
    tickFormatter: formatTick,
  };

  return (
    <div className="min-w-0">
      <p className="flex flex-wrap gap-x-4 gap-y-1 mb-stack-sm text-caption text-text-muted" aria-hidden="true">
        <LegendSwatch index={0} label="Temperature" />
        <LegendSwatch index={1} label="Feels like" />
        <LegendSwatch index={2} label="Chance of precipitation" />
      </p>
      <ChartFrame summary={hourlySummary(points, timezone, preferences)} height={192}>
        <LineChart data={rows} margin={MARGIN}>
          <CartesianGrid {...gridProps} />
          <XAxis {...xAxis} />
          <YAxis
            {...yAxisProps}
            width={Y_AXIS_WIDTH}
            domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
            allowDecimals={false}
            tickFormatter={(value: number) => `${Math.round(value)}°`}
          />
          {sunEvents.map((event, index) => (
            <ReferenceLine
              key={`${event.kind}-${event.time}`}
              x={event.time}
              strokeDasharray="2 3"
              style={{ stroke: "var(--ybz-color-border-input)" }}
              label={{
                value: `${event.kind === "sunrise" ? "Sunrise" : "Sunset"} ${formatTime(event.time, timezone, preferences)}`,
                // Label on the side with room, so it never runs off the chart's edge.
                position: event.time - first > (last - first) / 2 ? "insideTopRight" : "insideTopLeft",
                // Alternate rows so neighbouring labels never collide on narrow charts.
                dy: index % 2 === 0 ? 0 : 16,
                style: sunLabelStyle,
              }}
            />
          ))}
          <Tooltip
            {...tooltipProps(
              {
                formatLabel,
                formatValue: (value) =>
                  typeof value === "number" ? `${Math.round(value)}${UNIT_SYMBOLS[unit]}` : value,
              },
              "line",
            )}
          />
          <Line {...seriesLineProps(0, { highlight: true })} dataKey="temperature" name="Temperature" />
          <Line {...seriesLineProps(1)} dataKey="feelsLike" name="Feels like" />
        </LineChart>
      </ChartFrame>
      <ChartFrame
        summary="Chance of precipitation per hour, shown as bars and listed hour by hour below."
        height={56}
        className="mt-stack-xs"
      >
        <BarChart data={rows} margin={PRECIP_MARGIN} barCategoryGap={1}>
          <XAxis {...xAxis} hide />
          <YAxis
            {...yAxisProps}
            width={Y_AXIS_WIDTH}
            domain={[0, 100]}
            ticks={[0, 100]}
            tickFormatter={(value: number) => `${value}%`}
          />
          <Tooltip
            {...tooltipProps(
              {
                formatLabel,
                formatValue: (value) => (typeof value === "number" ? `${Math.round(value)}%` : value),
              },
              "bar",
            )}
          />
          <Bar
            dataKey="precipitationProbability"
            name="Chance of precipitation"
            className={SERIES_STYLES[2].colorClass}
            fill="currentColor"
            barSize={points.length > 24 ? 3 : 6}
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartFrame>
    </div>
  );
}
