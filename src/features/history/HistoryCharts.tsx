import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import {
  ChartFrame,
  chartTooltipProps,
  gridProps,
  SERIES_STYLES,
  seriesLineProps,
  xAxisProps,
  yAxisProps,
  type SeriesIndex,
} from "@/components/charts";
import { Card } from "@/components/ui";
import { formatDay, formatNumber, formatPrecipitation, formatTemperature, formatWind } from "@/lib/format";
import { convertPrecipitation, convertTemperature, convertWind, UNIT_SYMBOLS } from "@/lib/units";
import type { HistoricalDay } from "@/services/weather/models";
import type { Preferences } from "@/stores";
import { formatShortDate } from "./dates";
import type { HistorySummary } from "./historyStats";

/** A legend entry drawn with the series' own stroke, so the key carries both cues. */
export function SeriesKey({ index, label }: { index: SeriesIndex; label: string }) {
  const style = SERIES_STYLES[index];
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-text-muted">
      <svg aria-hidden="true" width="20" height="8" className={style.colorClass}>
        <line
          x1="1"
          y1="4"
          x2="19"
          y2="4"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeDasharray={style.strokeDasharray}
          strokeLinecap={style.strokeLinecap}
        />
      </svg>
      {label}
    </span>
  );
}

/** "Observed" or "Forecast": stated on every chart and figure so the two never blur. */
export function KindTag({ kind }: { kind: "Observed" | "Forecast" }) {
  return (
    <span className="inline-flex items-center border border-border-input rounded-chip px-2 py-0.5 text-caption font-medium text-text-muted">
      {kind}
    </span>
  );
}

function xAxis(timezone: string) {
  return (
    <XAxis
      {...xAxisProps}
      dataKey="time"
      type="number"
      scale="time"
      domain={["dataMin", "dataMax"]}
      tickFormatter={(t: unknown) => (typeof t === "number" ? formatShortDate(t, timezone) : "")}
    />
  );
}

function dayLabel(timezone: string) {
  return (label: string | number) =>
    typeof label === "number" ? formatDay(label, timezone, { withDate: true }) : label;
}

interface ChartProps {
  days: readonly HistoricalDay[];
  summary: HistorySummary;
  timezone: string;
  preferences: Preferences;
}

export function TemperatureChart({ days, summary, timezone, preferences }: ChartProps) {
  const unit = preferences.temperatureUnit;
  const data = days.map((d) => ({
    time: d.time,
    high: convertTemperature(d.temperatureMax, unit),
    low: convertTemperature(d.temperatureMin, unit),
  }));
  const text =
    summary.warmestDay === null || summary.coldestNight === null
      ? "No temperature values in this range."
      : `Observed daily highs average ${formatTemperature(summary.meanHigh, preferences)} and lows ${formatTemperature(summary.meanLow, preferences)}. The warmest day reached ${formatTemperature(summary.warmestDay.value, preferences)} on ${formatDay(summary.warmestDay.time, timezone, { withDate: true })}; the coldest night fell to ${formatTemperature(summary.coldestNight.value, preferences)} on ${formatDay(summary.coldestNight.time, timezone, { withDate: true })}.`;
  return (
    <Card label="Daily temperature" actions={<KindTag kind="Observed" />}>
      <div className="flex flex-wrap gap-4 mb-3">
        <SeriesKey index={0} label="High" />
        <SeriesKey index={1} label="Low" />
      </div>
      <ChartFrame summary={text} height={220}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...gridProps} />
          {xAxis(timezone)}
          <YAxis {...yAxisProps} domain={["auto", "auto"]} allowDecimals={false} unit="°" />
          <Tooltip
            {...chartTooltipProps({
              formatLabel: dayLabel(timezone),
              formatValue: (v) => (typeof v === "number" ? `${formatNumber(v)}${UNIT_SYMBOLS[unit]}` : v),
            })}
          />
          <Line {...seriesLineProps(0, { markers: days.length <= 31 })} dataKey="high" name="High" />
          <Line {...seriesLineProps(1, { markers: days.length <= 31 })} dataKey="low" name="Low" />
        </LineChart>
      </ChartFrame>
    </Card>
  );
}

export function PrecipitationChart({ days, summary, timezone, preferences }: ChartProps) {
  const unit = preferences.precipitationUnit;
  const data = days.map((d) => ({ time: d.time, value: convertPrecipitation(d.precipitationSum, unit) }));
  const text =
    summary.totalPrecipitation === null
      ? "No precipitation values in this range."
      : summary.wettestDay === null
        ? `No precipitation was observed on any day in this range.`
        : `Observed precipitation totals ${formatPrecipitation(summary.totalPrecipitation, preferences)}. The wettest day was ${formatDay(summary.wettestDay.time, timezone, { withDate: true })} with ${formatPrecipitation(summary.wettestDay.value, preferences)}.`;
  return (
    <Card label="Daily precipitation" actions={<KindTag kind="Observed" />}>
      <ChartFrame summary={text} height={180}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...gridProps} />
          {xAxis(timezone)}
          <YAxis {...yAxisProps} domain={[0, "auto"]} />
          <Tooltip
            {...chartTooltipProps(
              {
                formatLabel: dayLabel(timezone),
                formatValue: (v) =>
                  typeof v === "number" ? `${formatNumber(v, unit === "inch" ? 2 : 1)} ${UNIT_SYMBOLS[unit]}` : v,
              },
              "bar",
            )}
          />
          <Bar
            dataKey="value"
            name="Precipitation"
            className="text-text-primary"
            fill="currentColor"
            isAnimationActive={false}
            radius={[2, 2, 0, 0]}
          />
        </BarChart>
      </ChartFrame>
    </Card>
  );
}

export function WindChart({ days, summary, timezone, preferences }: ChartProps) {
  const unit = preferences.windUnit;
  const data = days.map((d) => ({
    time: d.time,
    wind: convertWind(d.windSpeedMax, unit),
    gust: convertWind(d.windGustsMax, unit),
  }));
  const text =
    summary.windiestDay === null
      ? "No wind values in this range."
      : `The windiest day was ${formatDay(summary.windiestDay.time, timezone, { withDate: true })} with a maximum wind of ${formatWind(summary.windiestDay.value, preferences)}${summary.strongestGust === null ? "" : `; the strongest gust was ${formatWind(summary.strongestGust.value, preferences)} on ${formatDay(summary.strongestGust.time, timezone, { withDate: true })}`}.`;
  return (
    <Card label="Maximum wind and gusts" actions={<KindTag kind="Observed" />}>
      <div className="flex flex-wrap gap-4 mb-3">
        <SeriesKey index={1} label="Gusts" />
        <SeriesKey index={0} label="Wind" />
      </div>
      <ChartFrame summary={text} height={180}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...gridProps} />
          {xAxis(timezone)}
          <YAxis {...yAxisProps} domain={[0, "auto"]} allowDecimals={false} />
          <Tooltip
            {...chartTooltipProps({
              formatLabel: dayLabel(timezone),
              formatValue: (v) => (typeof v === "number" ? `${formatNumber(v)} ${UNIT_SYMBOLS[unit]}` : v),
            })}
          />
          <Line {...seriesLineProps(0, { markers: days.length <= 31 })} dataKey="wind" name="Wind" />
          <Line {...seriesLineProps(1, { markers: days.length <= 31 })} dataKey="gust" name="Gusts" />
        </LineChart>
      </ChartFrame>
    </Card>
  );
}
