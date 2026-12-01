import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import {
  ChartFrame,
  chartTooltipProps,
  gridProps,
  seriesLineProps,
  xAxisProps,
  yAxisProps,
  type SeriesIndex,
} from "@/components/charts";
import { Card } from "@/components/ui";
import { formatDay, formatHour, formatNumber, formatTime } from "@/lib/format";
import type { AirQualityHourlyPoint, AqiStandard } from "@/services/weather/models";
import { usePreferences } from "@/stores";
import { STANDARD_SHORT_NAMES, trendExtremes } from "./airQuality";

interface TrendCardProps {
  hourly: readonly AirQualityHourlyPoint[];
  standard: AqiStandard;
  timezone: string;
}

/** Next 48 hours as two small charts sharing the time axis: the index, then PM2.5. */
export function AqiTrendCard({ hourly, standard, timezone }: TrendCardProps) {
  const name = STANDARD_SHORT_NAMES[standard];
  const aqiOf = (p: AirQualityHourlyPoint) => (standard === "european" ? p.europeanAqi : p.usAqi);
  return (
    <Card label="Next 48 hours">
      {hourly.length === 0 ? (
        <p className="text-body text-text-muted">No hourly forecast is available for this place.</p>
      ) : (
        <div className="flex flex-col gap-6">
          <TrendChart
            title={name}
            unit=""
            seriesIndex={0}
            points={hourly}
            value={aqiOf}
            timezone={timezone}
          />
          <TrendChart
            title="PM2.5"
            unit=" µg/m³"
            seriesIndex={1}
            points={hourly}
            value={(p) => p.pm2_5}
            timezone={timezone}
          />
        </div>
      )}
    </Card>
  );
}

function TrendChart({
  title,
  unit,
  seriesIndex,
  points,
  value,
  timezone,
}: {
  title: string;
  unit: string;
  seriesIndex: SeriesIndex;
  points: readonly AirQualityHourlyPoint[];
  value: (point: AirQualityHourlyPoint) => number | null;
  timezone: string;
}) {
  const { preferences } = usePreferences();
  const data = points.map((p) => ({ time: p.time, value: value(p) }));
  const extremes = trendExtremes(points, value);
  const summary =
    extremes === null
      ? `${title}: no values for the next 48 hours.`
      : `${title} ranges from ${formatNumber(extremes.min)} to ${formatNumber(extremes.max)}${unit} over the next 48 hours, highest at ${formatTime(extremes.maxTime, timezone, preferences)} on ${formatDay(extremes.maxTime, timezone, { weekday: "long" })}.`;

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 mb-2">
        <h3 className="text-label uppercase text-text-muted">
          {title}
          {unit !== "" && <span className="normal-case tracking-normal">{` (${unit.trim()})`}</span>}
        </h3>
        {extremes !== null && (
          <p className="text-caption text-text-muted tabular-nums" aria-hidden="true">
            {formatNumber(extremes.min)}–{formatNumber(extremes.max)}
          </p>
        )}
      </div>
      <ChartFrame summary={summary} height={140}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis
            {...xAxisProps}
            dataKey="time"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(t: unknown) => (typeof t === "number" ? formatHour(t, timezone, preferences) : "")}
          />
          <YAxis {...yAxisProps} domain={[0, "auto"]} allowDecimals={false} />
          <Tooltip
            {...chartTooltipProps({
              formatLabel: (label) =>
                typeof label === "number"
                  ? `${formatDay(label, timezone)} ${formatTime(label, timezone, preferences)}`
                  : label,
              formatValue: (v) => (typeof v === "number" ? `${formatNumber(v)}${unit}` : v),
            })}
          />
          <Line {...seriesLineProps(seriesIndex)} dataKey="value" name={title} />
        </LineChart>
      </ChartFrame>
    </div>
  );
}
