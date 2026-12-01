import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Card, DisplayValue, SegmentedControl, type SegmentedOption } from "@/components/ui";
import { ConditionIcon, WindDirection } from "@/components/weather";
import { cn } from "@/lib/cn";
import {
  accessibleText,
  formatDay,
  formatDuration,
  formatNumber,
  formatPercent,
  formatPrecipitation,
  formatTemperature,
  formatTime,
  formatWind,
  NOT_AVAILABLE,
} from "@/lib/format";
import type { DailyPoint } from "@/services/weather/models";
import type { ForecastDays, Preferences } from "@/stores/preferences";
import { periodExtent, rangeBar, uvCategory } from "./forecastMath";
import { StatGrid, type Stat } from "./StatGrid";

export interface DailyForecastProps {
  daily: readonly DailyPoint[];
  timezone: string;
  preferences: Preferences;
  /** Bound to the `forecastDays` preference. */
  onDaysChange: (days: ForecastDays) => void;
  /** Current temperature, marked on today's range bar. */
  currentTemperature?: number | null;
  /** The longer period is loading; the shorter list stays visible meanwhile. */
  updating?: boolean;
  className?: string;
}

const DAY_OPTIONS: readonly SegmentedOption<ForecastDays>[] = [
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
];

/** One row per day with a low–high bar on the period's scale; a row expands to the day's details. */
export function DailyForecast({
  daily,
  timezone,
  preferences,
  onDaysChange,
  currentTemperature = null,
  updating = false,
  className,
}: DailyForecastProps) {
  const [openDate, setOpenDate] = useState<string | null>(null);
  const extent = periodExtent(daily);

  return (
    <Card
      label="Daily"
      className={className}
      actions={
        <SegmentedControl
          label="Days shown"
          options={DAY_OPTIONS}
          value={preferences.forecastDays}
          onChange={onDaysChange}
        />
      }
    >
      {updating && (
        <p role="status" className="mb-stack-sm text-caption text-text-muted">
          Loading {preferences.forecastDays} days…
        </p>
      )}
      <ul className="flex flex-col">
        {daily.map((day, index) => (
          <DayRow
            key={day.date}
            day={day}
            isToday={index === 0}
            extent={extent}
            currentTemperature={index === 0 ? currentTemperature : null}
            open={openDate === day.date}
            onToggle={() => {
              setOpenDate((previous) => (previous === day.date ? null : day.date));
            }}
            timezone={timezone}
            preferences={preferences}
          />
        ))}
      </ul>
    </Card>
  );
}

interface DayRowProps {
  day: DailyPoint;
  isToday: boolean;
  extent: { min: number | null; max: number | null };
  currentTemperature: number | null;
  open: boolean;
  onToggle: () => void;
  timezone: string;
  preferences: Preferences;
}

function DayRow({ day, isToday, extent, currentTemperature, open, onToggle, timezone, preferences }: DayRowProps) {
  const panelId = useId();
  const weekday = isToday ? "Today" : formatDay(day.time, timezone);
  const fullDate = formatDay(day.time, timezone, { weekday: "long", withDate: true });
  const low = formatTemperature(day.temperatureMin, preferences, { withUnit: false });
  const high = formatTemperature(day.temperatureMax, preferences, { withUnit: false });
  const precipitationChance = formatPercent(day.precipitationProbabilityMax);
  // One explicit name, read once and with pauses: "Today, Tuesday, Dec 1, Overcast, …".
  // The visible short label ("Today", "Wed") stays out of it.
  const rowName = [
    isToday ? `Today, ${fullDate}` : fullDate,
    day.condition.description,
    `chance of precipitation ${accessibleText(precipitationChance)}`,
    `low ${accessibleText(low)}`,
    `high ${accessibleText(high)}`,
  ].join(", ");
  const bar = rangeBar(day.temperatureMin, day.temperatureMax, extent.min, extent.max);
  const nowMark =
    currentTemperature !== null && extent.min !== null && extent.max !== null && extent.max > extent.min
      ? Math.min(100, Math.max(0, ((currentTemperature - extent.min) / (extent.max - extent.min)) * 100))
      : null;

  return (
    <li className="border-b border-border-subtle last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={rowName}
        onClick={onToggle}
        className={cn(
          "flex w-full min-h-touch-target items-center gap-2 md:gap-3 rounded-tab px-1 py-stack-sm text-left tabular-nums",
          "transition-colors duration-(--ybz-motion-duration-hover) ease-standard hover:bg-state-hover",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
        )}
      >
        <span className="w-12 shrink-0 text-body text-text-primary">
          <span aria-hidden="true">{weekday}</span>
        </span>
        <span className="shrink-0 text-text-secondary">
          <ConditionIcon family={day.condition.family} isDay size="lg" />
        </span>
        <span className="w-10 shrink-0 text-caption text-text-muted">
          <DisplayValue value={precipitationChance} />
        </span>
        <span className="w-8 shrink-0 text-right text-value text-text-muted">
          <DisplayValue value={low} />
        </span>
        <span aria-hidden="true" className="relative h-1.5 min-w-8 flex-1 rounded-pill border border-border-subtle bg-surface-chrome">
          {bar && (
            <span
              className="absolute inset-y-0 rounded-pill bg-text-muted"
              style={{ left: `${bar.start}%`, width: `${bar.width}%` }}
            />
          )}
          {nowMark !== null && (
            <span
              className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-pill border border-surface-card bg-text-primary"
              style={{ left: `${nowMark}%` }}
            />
          )}
        </span>
        <span className="w-8 shrink-0 text-right text-value text-text-primary">
          <DisplayValue value={high} />
        </span>
        <ChevronDown
          aria-hidden="true"
          size={16}
          strokeWidth={1.75}
          className={cn(
            "shrink-0 text-text-muted transition-transform duration-(--ybz-motion-duration-hover) ease-standard",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={panelId} hidden={!open} className="px-1 pt-stack-sm pb-stack-lg">
        {open && <DayDetails day={day} timezone={timezone} preferences={preferences} />}
      </div>
    </li>
  );
}

function DayDetails({ day, timezone, preferences }: { day: DailyPoint; timezone: string; preferences: Preferences }) {
  const feelsLow = formatTemperature(day.apparentTemperatureMin, preferences, { withUnit: false });
  const feelsHigh = formatTemperature(day.apparentTemperatureMax, preferences, { withUnit: false });
  const feelsLike = feelsLow === NOT_AVAILABLE && feelsHigh === NOT_AVAILABLE ? NOT_AVAILABLE : `${feelsLow} to ${feelsHigh}`;
  const gusts = formatWind(day.windGustsMax, preferences);
  const uvMax = formatNumber(day.uvIndexMax);
  const category = uvCategory(day.uvIndexMax);
  const stats: Stat[] = [
    { label: "Feels like", value: feelsLike },
    { label: "Precipitation", value: formatPrecipitation(day.precipitationSum, preferences) },
    {
      label: "Wind max",
      value: (
        <span className="inline-flex items-center gap-2">
          <DisplayValue value={formatWind(day.windSpeedMax, preferences)} />
          <WindDirection degrees={day.windDirectionDominant} size="sm" showLabel className="text-text-secondary" />
        </span>
      ),
      ...(gusts === NOT_AVAILABLE ? {} : { note: `Gusts ${gusts}` }),
    },
    { label: "UV max", value: uvMax, ...(category !== null ? { note: category } : {}) },
    { label: "Sunrise", value: formatTime(day.sunrise, timezone, preferences) },
    { label: "Sunset", value: formatTime(day.sunset, timezone, preferences) },
    { label: "Daylight", value: formatDuration(day.daylightDuration) },
  ];
  return <StatGrid stats={stats} className="md:grid-cols-4" />;
}
