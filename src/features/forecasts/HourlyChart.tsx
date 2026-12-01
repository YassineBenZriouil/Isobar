import { useSyncExternalStore } from "react";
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
  type LabelProps,
} from "recharts";
import {
  ChartFrame,
  chartTooltipProps,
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
/** Height of one row of sunrise / sunset labels in the band reserved above the plot. */
const SUN_LABEL_ROW = 16;
const PRECIP_MARGIN = { top: 4, right: 8, bottom: 0, left: 0 };

const sunLabelStyle = {
  fill: "var(--ybz-color-text-muted)",
  fontSize: "var(--ybz-type-caption-size)",
  fontVariantNumeric: "tabular-nums",
};

/** The YBZ `md` breakpoint (48rem); media queries cannot read the token. */
const MD_QUERY = "(min-width: 48rem)";

function subscribeToMd(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const query = window.matchMedia(MD_QUERY);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

/** True from `md` up; true where matchMedia is missing (tests), so labels show by default. */
function useAtLeastMd(): boolean {
  return useSyncExternalStore(
    subscribeToMd,
    () => typeof window.matchMedia !== "function" || window.matchMedia(MD_QUERY).matches,
    () => true,
  );
}

/**
 * Top margin of the temperature chart: a band above the plot for the sunrise / sunset labels
 * (two rows when there is more than one event), so a label never sits on the lines.
 */
function chartMargin(eventCount: number) {
  const rows = eventCount === 0 ? 0 : eventCount === 1 ? 1 : 2;
  return { top: 8 + rows * SUN_LABEL_ROW, right: 8, bottom: 0, left: 0 };
}

interface SunLabelOptions {
  text: string;
  /** 0 is the upper row. Events alternate rows, so labels in one row are a day apart. */
  row: 0 | 1;
  rows: 1 | 2;
  /** Which side of the line the text runs, so it never leaves the chart. */
  anchor: "start" | "end";
}

/** Draws a reference-line label in the band above the plot, never inside it. */
function sunLabel({ text, row, rows, anchor }: SunLabelOptions) {
  return function SunLabel({ viewBox }: LabelProps) {
    if (!viewBox || !("x" in viewBox) || typeof viewBox.x !== "number" || typeof viewBox.y !== "number") {
      return <g />;
    }
    // Baseline of each row: the lower row sits just above the plot, the upper one above that.
    const baseline = viewBox.y - 4 - (rows - 1 - row) * SUN_LABEL_ROW;
    return (
      <text x={viewBox.x + (anchor === "start" ? 2 : -2)} y={baseline} textAnchor={anchor} style={sunLabelStyle}>
        {text}
      </text>
    );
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
 * x scale. Sunrise and sunset are marked with dashed reference lines, labelled in a band above
 * the plot (text hidden on phones for the 48-hour range; the hour list still lists them).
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
  // The first point is the hour under way and carries current conditions, so it reads "Now".
  const formatLabel = (value: string | number) =>
    typeof value === "number"
      ? value === first && points.length > 0
        ? "Now"
        : formatTime(value, timezone, preferences)
      : value;
  // Below `md` the 48-hour range is too dense for text: keep the dashed lines, drop the labels
  // and their band (the hour list below still lists sunrise and sunset).
  const atLeastMd = useAtLeastMd();
  const showSunLabels = atLeastMd || points.length <= 24;
  const labelRows = sunEvents.length > 1 ? 2 : 1;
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
        <LineChart data={rows} margin={chartMargin(showSunLabels ? sunEvents.length : 0)}>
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
              label={
                showSunLabels
                  ? {
                      content: sunLabel({
                        text: `${event.kind === "sunrise" ? "Sunrise" : "Sunset"} ${formatTime(event.time, timezone, preferences)}`,
                        row: labelRows === 2 && index % 2 === 0 ? 0 : 1,
                        rows: labelRows,
                        anchor: event.time - first > (last - first) / 2 ? "end" : "start",
                      }),
                    }
                  : undefined
              }
            />
          ))}
          <Tooltip
            {...chartTooltipProps(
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
            {...chartTooltipProps(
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
