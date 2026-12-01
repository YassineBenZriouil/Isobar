import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import {
  ChartFrame,
  chartTooltipProps,
  SERIES_STYLES,
  SeriesMarker,
  gridProps,
  seriesLineProps,
  xAxisProps,
  yAxisProps,
  type SeriesIndex,
} from "@/components/charts";
import { RefreshCw } from "lucide-react";
import { Card, DisplayValue, GhostButton, SourceNote } from "@/components/ui";
import { ConditionIcon } from "@/components/weather";
import { cn } from "@/lib/cn";
import {
  NOT_AVAILABLE,
  formatCompassDirection,
  formatPercent,
  formatTemperature,
  formatWind,
} from "@/lib/format";
import { describeQueryError } from "@/lib/queryCopy";
import { UNIT_SYMBOLS } from "@/lib/units";
import { useOnline } from "@/lib/useOnline";
import { useForecast } from "@/services/weather/hooks";
import type { ForecastBundle, GeoLocation, WeatherServiceError } from "@/services/weather/models";
import { usePreferences, useTheme, type Preferences } from "@/stores";
import {
  CHART_HOURS,
  MAX_COMPARE,
  MIN_COMPARE,
  buildChartRows,
  pruneComparison,
  toggleComparison,
  type ChartRow,
} from "./comparison";
import { placeDetail, placeFullName } from "./placeLabel";

type ForecastQuery = UseQueryResult<ForecastBundle, WeatherServiceError>;

interface Column {
  place: GeoLocation;
  query: ForecastQuery;
  series: SeriesIndex;
}

interface Metric {
  label: string;
  value: (bundle: ForecastBundle, prefs: Preferences) => string;
}

const METRICS: Metric[] = [
  { label: "Temperature", value: (b, p) => formatTemperature(b.current.temperature, p) },
  { label: "Feels like", value: (b, p) => formatTemperature(b.current.apparentTemperature, p) },
  { label: "Condition", value: (b) => b.current.condition.description || NOT_AVAILABLE },
  {
    label: "High / low today",
    value: (b, p) => {
      const today = b.daily[0];
      if (!today) return NOT_AVAILABLE;
      const high = formatTemperature(today.temperatureMax, p, { withUnit: false });
      const low = formatTemperature(today.temperatureMin, p, { withUnit: false });
      return high === NOT_AVAILABLE && low === NOT_AVAILABLE ? NOT_AVAILABLE : `${high} / ${low}`;
    },
  },
  { label: "Rain chance today", value: (b) => formatPercent(b.daily[0]?.precipitationProbabilityMax ?? null) },
  {
    label: "Wind",
    value: (b, p) => {
      const speed = formatWind(b.current.windSpeed, p);
      if (speed === NOT_AVAILABLE) return NOT_AVAILABLE;
      const direction = formatCompassDirection(b.current.windDirection);
      return direction === NOT_AVAILABLE ? speed : `${speed} ${direction}`;
    },
  },
  { label: "Humidity", value: (b) => formatPercent(b.current.humidity) },
];

export interface ComparePlacesProps {
  /** Saved and recent places the user can pick from, in display order. */
  candidates: GeoLocation[];
}

/** Pick 2 to 4 places; compare current conditions and the next 24 hours side by side. */
export function ComparePlaces({ candidates }: ComparePlacesProps) {
  const { preferences } = usePreferences();
  const online = useOnline();
  const candidateIds = useMemo(() => candidates.map((place) => place.id), [candidates]);
  const [chosen, setChosen] = useState<string[]>(() => candidateIds.slice(0, MIN_COMPARE));
  const [limitHit, setLimitHit] = useState(false);
  const selected = pruneComparison(chosen, candidateIds);
  const byId = new Map(candidates.map((place) => [place.id, place]));

  // A fixed number of hook calls: one query per slot, disabled while the slot is empty.
  const places = [0, 1, 2, 3].map((slot) => {
    const id = selected[slot];
    return id === undefined ? null : (byId.get(id) ?? null);
  });
  const queries = [
    useForecast(places[0] ?? null, { days: preferences.forecastDays }),
    useForecast(places[1] ?? null, { days: preferences.forecastDays }),
    useForecast(places[2] ?? null, { days: preferences.forecastDays }),
    useForecast(places[3] ?? null, { days: preferences.forecastDays }),
  ];
  const columns: Column[] = [];
  places.forEach((place, slot) => {
    const query = queries[slot];
    if (place !== null && query !== undefined) columns.push({ place, query, series: toSeriesIndex(slot) });
  });

  if (candidates.length < MIN_COMPARE) {
    return (
      <Card label="Compare">
        <p className="text-body text-text-muted">
          Save or open at least {MIN_COMPARE} places to compare them side by side.
        </p>
      </Card>
    );
  }

  return (
    <Card label="Compare">
      <fieldset className="min-w-0">
        <legend className="text-body text-text-muted mb-3">
          Pick {MIN_COMPARE} to {MAX_COMPARE} places. {selected.length} selected.
        </legend>
        <div className="flex flex-wrap gap-2">
          {candidates.map((place) => {
            const isOn = selected.includes(place.id);
            const full = !isOn && selected.length >= MAX_COMPARE;
            return (
              <GhostButton
                key={place.id}
                active={isOn}
                aria-disabled={full || undefined}
                title={full ? `Up to ${MAX_COMPARE} places` : undefined}
                className={cn("max-w-full", full && "opacity-40")}
                onClick={() => {
                  const result = toggleComparison(selected, place.id);
                  setChosen(result.selected);
                  setLimitHit(result.limited);
                }}
              >
                <span className="truncate">{place.name}</span>
              </GhostButton>
            );
          })}
        </div>
        <p className="mt-2 text-caption text-text-muted" aria-live="polite">
          {limitHit ? `You can compare up to ${MAX_COMPARE} places. Deselect one first.` : ""}
        </p>
      </fieldset>

      {/* One announcement for all failed places; the visible blocks below are not live regions. */}
      <p className="sr-only" role="status">
        {columns.length >= MIN_COMPARE ? failureAnnouncement(columns, online) : ""}
      </p>

      {columns.length < MIN_COMPARE ? (
        <p className="mt-4 text-body text-text-muted">Pick at least {MIN_COMPARE} places to compare.</p>
      ) : (
        <>
          <ComparisonTable columns={columns} prefs={preferences} online={online} />
          <ComparisonStack columns={columns} prefs={preferences} online={online} />
          <div className="mt-6">
            <h3 className="text-label uppercase text-text-muted mb-3">Temperature, next {CHART_HOURS} hours</h3>
            <TemperatureComparison columns={columns} prefs={preferences} />
          </div>
          {columns[0]?.query.data && <SourceNote className="mt-4" provenance={columns[0].query.data.provenance} />}
        </>
      )}
    </Card>
  );
}

function toSeriesIndex(slot: number): SeriesIndex {
  switch (slot) {
    case 1:
      return 1;
    case 2:
      return 2;
    case 3:
      return 3;
    default:
      return 0;
  }
}

/**
 * Nothing to show: the query failed, or it is paused because the browser is offline
 * (networkMode "offlineFirst"). The error is shown once per place, not in every cell.
 */
function hasFailed(query: ForecastQuery): boolean {
  return query.data === undefined && (query.isError || query.fetchStatus === "paused");
}

function failureCopy(query: ForecastQuery, online: boolean) {
  return describeQueryError(query.error, "the forecast", online && query.fetchStatus !== "paused");
}

function failureAnnouncement(columns: Column[], online: boolean): string {
  const failed = columns.filter((column) => hasFailed(column.query));
  const first = failed[0];
  if (!first) return "";
  const names = failed.map((column) => column.place.name).join(", ");
  const { title } = failureCopy(first.query, online);
  return `${names}: ${title}`;
}

/** One error per failed place: what happened, what to do, and one retry. */
function PlaceError({ place, query, online }: { place: GeoLocation; query: ForecastQuery; online: boolean }) {
  const { title, body } = failureCopy(query, online);
  return (
    <div className="flex flex-col items-start gap-1">
      <p className="text-value text-error-text">{title}</p>
      {body !== "" && <p className="text-body text-text-muted">{body}</p>}
      <GhostButton
        className="mt-1"
        disabled={query.isFetching}
        aria-busy={query.isFetching || undefined}
        aria-label={`Try again for ${placeFullName(place)}`}
        icon={<RefreshCw aria-hidden="true" size={16} strokeWidth={1.75} />}
        onClick={() => {
          void query.refetch();
        }}
      >
        Try again
      </GhostButton>
    </div>
  );
}

function CellValue({ metric, query, prefs }: { metric: Metric; query: ForecastQuery; prefs: Preferences }) {
  if (query.data) return <MetricValue metric={metric} bundle={query.data} prefs={prefs} />;
  if (hasFailed(query)) return <DisplayValue value={NOT_AVAILABLE} />;
  return <span className="text-text-muted">Loading…</span>;
}

/** Desktop: places as columns, metrics as rows. */
function ComparisonTable({ columns, prefs, online }: { columns: Column[]; prefs: Preferences; online: boolean }) {
  const anyFailed = columns.some((column) => hasFailed(column.query));
  return (
    <div className="hidden md:block mt-4 overflow-x-auto">
      <table className="w-full table-fixed text-body text-text-secondary tabular-nums">
        <caption className="sr-only">Current conditions compared</caption>
        <thead>
          <tr className="border-b border-border-subtle">
            <td className="w-40 py-2 pr-3" />
            {columns.map(({ place, series }) => (
              <th key={place.id} scope="col" className="py-2 px-3 text-left align-bottom">
                <span className="flex items-center gap-2">
                  <SeriesSwatch series={series} />
                  <span className="min-w-0">
                    <span className="block text-title text-text-primary truncate">{place.name}</span>
                    <span className="block text-caption text-text-muted font-normal truncate">{placeDetail(place)}</span>
                  </span>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {anyFailed && (
            <tr className="border-b border-border-subtle">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-text-muted whitespace-nowrap align-top">
                Status
              </th>
              {columns.map(({ place, query }) => (
                <td key={place.id} className="py-3 px-3 align-top">
                  {hasFailed(query) && <PlaceError place={place} query={query} online={online} />}
                </td>
              ))}
            </tr>
          )}
          {METRICS.map((metric) => (
            <tr key={metric.label} className="border-b border-border-subtle last:border-b-0">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-text-muted whitespace-nowrap">
                {metric.label}
              </th>
              {columns.map(({ place, query }) => (
                <td key={place.id} className="py-2 px-3 text-value">
                  <CellValue metric={metric} query={query} prefs={prefs} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MetricValue({ metric, bundle, prefs }: { metric: Metric; bundle: ForecastBundle; prefs: Preferences }) {
  const value = metric.value(bundle, prefs);
  if (metric.label === "Condition" && value !== NOT_AVAILABLE) {
    return (
      <span className="inline-flex items-center gap-2">
        <ConditionIcon family={bundle.current.condition.family} isDay={bundle.current.condition.isDay} size="sm" />
        {value}
      </span>
    );
  }
  return <DisplayValue value={value} />;
}

/** Phones: one block per place, stacked. */
function ComparisonStack({ columns, prefs, online }: { columns: Column[]; prefs: Preferences; online: boolean }) {
  return (
    <ul className="md:hidden mt-4 flex flex-col">
      {columns.map(({ place, query, series }) => (
        <li key={place.id} className="py-3 border-t border-border-subtle first:border-t-0">
          <h3 className="flex items-center gap-2 mb-2">
            <SeriesSwatch series={series} />
            <span className="min-w-0">
              <span className="block text-title text-text-primary truncate">{place.name}</span>
              <span className="block text-caption text-text-muted truncate">{placeDetail(place)}</span>
            </span>
          </h3>
          {query.data ? (
            <dl className="flex flex-col gap-2">
              {METRICS.map((metric) => (
                <div key={metric.label} className="flex items-center justify-between gap-3 min-w-0">
                  <dt className="text-body text-text-muted">{metric.label}</dt>
                  <dd className="text-value text-text-secondary text-right tabular-nums min-w-0 break-words">
                    <MetricValue metric={metric} bundle={query.data} prefs={prefs} />
                  </dd>
                </div>
              ))}
            </dl>
          ) : hasFailed(query) ? (
            <PlaceError place={place} query={query} online={online} />
          ) : (
            <p className="text-body text-text-muted">Loading…</p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Line sample + marker: the series' two cues, used as the legend key. */
function SeriesSwatch({ series }: { series: SeriesIndex }) {
  const style = SERIES_STYLES[series];
  return (
    <svg aria-hidden="true" focusable="false" width="24" height="12" className={cn("shrink-0", style.colorClass)}>
      <line
        x1="1"
        y1="6"
        x2="23"
        y2="6"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeDasharray={style.strokeDasharray}
        strokeLinecap={style.strokeLinecap}
      />
      <SeriesMarker shape={style.marker} cx={12} cy={6} r={3} />
    </svg>
  );
}

function hourLabel(hour: number): string {
  return hour === 0 ? "Now" : `+${hour} h`;
}

function TemperatureComparison({ columns, prefs }: { columns: Column[]; prefs: Preferences }) {
  const { effectiveTheme } = useTheme();
  const loaded = columns.filter((column) => column.query.data !== undefined);
  if (loaded.length === 0) {
    const allFailed = columns.every((column) => hasFailed(column.query));
    return (
      <p className="text-body text-text-muted">
        {allFailed ? "The chart appears once the forecasts load." : "Loading…"}
      </p>
    );
  }
  const rows = buildChartRows(
    columns.map((column) => column.query.data),
    prefs.temperatureUnit,
  );
  const values = rows.flatMap((row) => columns.map((_, index) => row[`s${index}`] ?? null)).filter(
    (value): value is number => value !== null,
  );
  const domain: [number, number] =
    values.length > 0 ? [Math.floor(Math.min(...values)) - 1, Math.ceil(Math.max(...values)) + 1] : [0, 1];

  const summary = columns
    .map(({ place, query }) => {
      const temps = (query.data?.hourly.slice(0, CHART_HOURS + 1) ?? [])
        .map((point) => point.temperature)
        .filter((value): value is number => value !== null);
      if (temps.length === 0) return `${place.name}: not available`;
      return `${place.name} ${formatTemperature(Math.min(...temps), prefs)} to ${formatTemperature(Math.max(...temps), prefs)}`;
    })
    .join("; ");

  // The fourth grey is below 3:1 in light: use small multiples there (data-visualisation spec).
  const smallMultiples = columns.length === MAX_COMPARE && effectiveTheme === "light";

  if (smallMultiples) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {columns.map((column, index) => (
          <div key={column.place.id} className="min-w-0">
            <p className="text-body text-text-secondary mb-1 truncate">{column.place.name}</p>
            <TemperatureChart
              rows={rows}
              series={[{ key: `s${index}`, name: column.place.name, style: 0 }]}
              domain={domain}
              prefs={prefs}
              height={140}
              summary={`Temperature over the next ${CHART_HOURS} hours in ${column.place.name}.`}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <TemperatureChart
        rows={rows}
        series={columns.map((column, index) => ({ key: `s${index}`, name: column.place.name, style: column.series }))}
        domain={domain}
        prefs={prefs}
        height={220}
        summary={`Temperature over the next ${CHART_HOURS} hours: ${summary}.`}
      />
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2" aria-label="Legend">
        {columns.map((column) => (
          <li key={column.place.id} className="flex items-center gap-2 text-caption text-text-muted min-w-0">
            <SeriesSwatch series={column.series} />
            <span className="truncate">{column.place.name}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

interface ChartSeries {
  key: `s${number}`;
  name: string;
  style: SeriesIndex;
}

function TemperatureChart({
  rows,
  series,
  domain,
  prefs,
  height,
  summary,
}: {
  rows: ChartRow[];
  series: ChartSeries[];
  domain: [number, number];
  prefs: Preferences;
  height: number;
  summary: string;
}) {
  const unitSymbol = UNIT_SYMBOLS[prefs.temperatureUnit];
  return (
    <ChartFrame summary={summary} height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...gridProps} />
        <XAxis
          {...xAxisProps}
          dataKey="hour"
          type="number"
          domain={[0, CHART_HOURS]}
          ticks={[0, 6, 12, 18, 24]}
          tickFormatter={(value: number) => hourLabel(value)}
        />
        <YAxis {...yAxisProps} domain={domain} allowDecimals={false} tickFormatter={(value: number) => `${value}°`} />
        <Tooltip
          {...chartTooltipProps({
            formatLabel: (label) => (typeof label === "number" ? hourLabel(label) : label),
            formatValue: (value) => (typeof value === "number" ? `${Math.round(value)}${unitSymbol}` : value),
          })}
        />
        {series.map((item) => (
          <Line key={item.key} {...seriesLineProps(item.style)} dataKey={item.key} name={item.name} />
        ))}
      </LineChart>
    </ChartFrame>
  );
}
