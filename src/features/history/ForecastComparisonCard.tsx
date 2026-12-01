import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartFrame, chartTooltipProps, gridProps, seriesLineProps, xAxisProps, yAxisProps } from "@/components/charts";
import { Card, DataRow, ErrorState, LoadingNotice } from "@/components/ui";
import { formatDay, formatNumber, formatShortDate, formatTemperature } from "@/lib/format";
import { describeQueryError } from "@/lib/queryCopy";
import { convertTemperature, UNIT_SYMBOLS } from "@/lib/units";
import { useOnline } from "@/lib/useOnline";
import { useForecast, useHistory } from "@/services/weather/hooks";
import type { GeoLocation } from "@/services/weather/models";
import type { Preferences } from "@/stores";
import { KindTag, SeriesKey } from "./HistoryCharts";
import { sameDateLastYear } from "./historyRange";
import { buildComparison, mean, type ComparisonRow } from "./historyStats";

export const COMPARISON_DAYS = 7;

/**
 * Next 7 days of forecast against what was observed on the same dates last year. Observed is
 * series 1 (solid, filled circles); Forecast is series 3 (dotted, squares), the stroke used for
 * forecast data on this page.
 */
export function ForecastComparisonCard({ location, preferences }: { location: GeoLocation; preferences: Preferences }) {
  const online = useOnline();
  const forecast = useForecast(location, { days: preferences.forecastDays });
  const forecastDays = forecast.data?.daily.slice(0, COMPARISON_DAYS) ?? [];
  const first = forecastDays[0];
  const last = forecastDays[forecastDays.length - 1];
  const observed = useHistory(first === undefined ? null : location, {
    startDate: first === undefined ? "" : sameDateLastYear(first.date),
    endDate: last === undefined ? "" : sameDateLastYear(last.date),
  });

  const title = "Next 7 days vs the same dates last year";
  const failed = forecast.error ?? observed.error;

  let body;
  if (forecast.data !== undefined && forecastDays.length === 0) {
    body = <p className="text-body text-text-muted">The forecast source in use doesn't supply daily forecasts, so there is nothing to compare.</p>;
  } else if (forecast.data === undefined || observed.data === undefined) {
    body =
      failed !== null ? (
        <ErrorState
          {...describeQueryError(failed, "comparison data", online)}
          onRetry={() => {
            if (forecast.isError) void forecast.refetch();
            if (observed.isError) void observed.refetch();
          }}
          retrying={forecast.isFetching || observed.isFetching}
        />
      ) : (
        <LoadingNotice>Loading the comparison…</LoadingNotice>
      );
  } else {
    body = (
      <ComparisonBody
        rows={buildComparison(forecastDays, observed.data.days)}
        timezone={forecast.data.timezone}
        preferences={preferences}
      />
    );
  }

  return (
    <Card
      label={title}
      actions={
        <span className="flex gap-2">
          <KindTag kind="Forecast" />
          <KindTag kind="Observed" />
        </span>
      }
    >
      {body}
    </Card>
  );
}

export function ComparisonBody({
  rows,
  timezone,
  preferences,
}: {
  rows: readonly ComparisonRow[];
  timezone: string;
  preferences: Preferences;
}) {
  const unit = preferences.temperatureUnit;
  const forecastHigh = mean(rows.map((r) => r.forecastMax));
  const observedHigh = mean(rows.map((r) => r.observedMax));
  const forecastLow = mean(rows.map((r) => r.forecastMin));
  const observedLow = mean(rows.map((r) => r.observedMin));
  // A temperature difference converts by scale only (°F differences are 9/5 of °C ones).
  const difference =
    forecastHigh === null || observedHigh === null
      ? null
      : convertTemperature(forecastHigh, unit) - convertTemperature(observedHigh, unit);
  const differenceText =
    difference === null
      ? "There isn't enough data to compare the highs."
      : Math.abs(difference) < 0.5
        ? "Forecast highs are about the same as observed highs on these dates last year."
        : `Forecast highs average ${formatNumber(Math.abs(difference))} ${UNIT_SYMBOLS[unit]} ${difference > 0 ? "warmer" : "colder"} than observed highs on these dates last year.`;

  const data = rows.map((r) => ({
    time: r.time,
    forecast: convertTemperature(r.forecastMax, unit),
    observed: convertTemperature(r.observedMax, unit),
  }));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-text-secondary">{differenceText}</p>
      <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        <DataRow label="Forecast mean high" value={formatTemperature(forecastHigh, preferences)} />
        <DataRow label="Observed mean high, last year" value={formatTemperature(observedHigh, preferences)} />
        <DataRow label="Forecast mean low" value={formatTemperature(forecastLow, preferences)} />
        <DataRow label="Observed mean low, last year" value={formatTemperature(observedLow, preferences)} />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap gap-4 mb-3">
          <SeriesKey index={0} label="Observed high, last year" />
          <SeriesKey index={2} label="Forecast high" />
        </div>
        <ChartFrame summary={`Daily highs. ${differenceText}`} height={180}>
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              {...xAxisProps}
              dataKey="time"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(t: unknown) => (typeof t === "number" ? formatShortDate(t, timezone) : "")}
            />
            <YAxis {...yAxisProps} domain={["auto", "auto"]} allowDecimals={false} unit="°" />
            <Tooltip
              {...chartTooltipProps({
                formatLabel: (label) =>
                  typeof label === "number" ? formatDay(label, timezone, { withDate: true }) : label,
                formatValue: (v) => (typeof v === "number" ? `${formatNumber(v)}${UNIT_SYMBOLS[unit]}` : v),
              })}
            />
            <Line {...seriesLineProps(0, { markers: true })} dataKey="observed" name="Observed high, last year" />
            <Line {...seriesLineProps(2, { markers: true })} dataKey="forecast" name="Forecast high" />
          </LineChart>
        </ChartFrame>
      </div>
    </div>
  );
}
