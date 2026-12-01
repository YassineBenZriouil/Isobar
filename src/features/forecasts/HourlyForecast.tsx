import { Sunrise, Sunset } from "lucide-react";
import { useState } from "react";
import { Card, DisplayValue, SegmentedControl, type SegmentedOption } from "@/components/ui";
import { ConditionIcon, WindDirection } from "@/components/weather";
import { cn } from "@/lib/cn";
import { formatPercent, formatPrecipitation, formatTemperature, formatTime, formatWind } from "@/lib/format";
import type { CurrentConditions, DailyPoint, HourlyPoint } from "@/services/weather/models";
import type { Preferences } from "@/stores/preferences";
import { hoursInRange, sunEventsBetween, withCurrentHour, type HourlyRange, type SunEvent } from "./forecastMath";
import { HourlyChart } from "./HourlyChart";

export interface HourlyForecastProps {
  hourly: readonly HourlyPoint[];
  /** For sunrise and sunset inside the range. */
  daily: readonly DailyPoint[];
  /**
   * Current conditions: the hour under way ("Now") shows these temperature, wind and condition
   * values so it matches the headline. Its chance of precipitation stays the hour's.
   */
  current?: CurrentConditions | null;
  timezone: string;
  preferences: Preferences;
  className?: string;
}

const RANGE_OPTIONS: readonly SegmentedOption<HourlyRange>[] = [
  { value: 12, label: "12 h" },
  { value: 24, label: "24 h" },
  { value: 48, label: "48 h" },
];

const HOUR = 3_600_000;

type ListItem = { kind: "hour"; point: HourlyPoint; index: number } | { kind: "sun"; event: SunEvent };

/** Hours in order, with sunrise and sunset slotted in after the hour they fall in. */
function listItems(points: readonly HourlyPoint[], events: readonly SunEvent[]): ListItem[] {
  const items: ListItem[] = [];
  points.forEach((point, index) => {
    items.push({ kind: "hour", point, index });
    for (const event of events) {
      if (event.time >= point.time && event.time < point.time + HOUR) items.push({ kind: "sun", event });
    }
  });
  return items;
}

/** The next 12, 24 or 48 hours: a chart for the shape, a scrollable list for the numbers. */
export function HourlyForecast({ hourly, daily, current, timezone, preferences, className }: HourlyForecastProps) {
  const [range, setRange] = useState<HourlyRange>(24);
  const points = hoursInRange(withCurrentHour(hourly, current), range);
  const first = points[0];
  const last = points[points.length - 1];
  const events = first && last ? sunEventsBetween(daily, first.time, last.time + HOUR - 1) : [];
  const items = listItems(points, events);

  return (
    <Card
      label="Hourly"
      className={className}
      actions={<SegmentedControl label="Hours shown" options={RANGE_OPTIONS} value={range} onChange={setRange} />}
    >
      <HourlyChart points={points} sunEvents={events} timezone={timezone} preferences={preferences} />

      <div
        role="region"
        aria-label={`Hour by hour, next ${points.length} hours`}
        tabIndex={0}
        className={cn(
          // `relative` keeps the sr-only (absolutely positioned) labels inside the scroll box.
          "relative mt-stack-lg overflow-x-auto overscroll-x-contain rounded-tab",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
        )}
      >
        <ol className="flex w-max gap-1 pb-stack-sm">
          {items.map((item) =>
            item.kind === "hour" ? (
              <HourItem
                key={item.point.time}
                point={item.point}
                isNow={item.index === 0}
                timezone={timezone}
                preferences={preferences}
              />
            ) : (
              <SunItem key={`${item.event.kind}-${item.event.time}`} event={item.event} timezone={timezone} preferences={preferences} />
            ),
          )}
        </ol>
      </div>
    </Card>
  );
}

function HourItem({
  point,
  isNow,
  timezone,
  preferences,
}: {
  point: HourlyPoint;
  isNow: boolean;
  timezone: string;
  preferences: Preferences;
}) {
  return (
    <li className="flex w-18 shrink-0 flex-col items-start gap-stack-sm rounded-tab px-2 py-stack-sm tabular-nums">
      <span className={cn("text-caption", isNow ? "text-text-primary font-medium" : "text-text-muted")}>
        {isNow ? "Now" : formatTime(point.time, timezone, preferences)}
      </span>
      <span className="text-text-secondary">
        <ConditionIcon family={point.condition.family} isDay={point.condition.isDay} size="lg" />
        <span className="sr-only">{point.condition.description}</span>
      </span>
      <span className="text-value text-text-primary">
        <DisplayValue value={formatTemperature(point.temperature, preferences, { withUnit: false })} />
      </span>
      <span className="text-caption text-text-secondary">
        <span className="sr-only">Chance of precipitation </span>
        <DisplayValue value={formatPercent(point.precipitationProbability)} />
      </span>
      <span className="text-caption text-text-muted whitespace-nowrap">
        <span className="sr-only">Precipitation </span>
        <DisplayValue value={formatPrecipitation(point.precipitation, preferences)} />
      </span>
      <span className="flex items-center gap-1 text-caption text-text-muted whitespace-nowrap">
        <span className="sr-only">Wind </span>
        <DisplayValue value={formatWind(point.windSpeed, preferences)} />
        <WindDirection degrees={point.windDirection} size="sm" />
      </span>
    </li>
  );
}

function SunItem({ event, timezone, preferences }: { event: SunEvent; timezone: string; preferences: Preferences }) {
  const Icon = event.kind === "sunrise" ? Sunrise : Sunset;
  return (
    <li className="flex w-18 shrink-0 flex-col items-start gap-stack-sm rounded-tab bg-state-hover px-2 py-stack-sm tabular-nums">
      <span className="text-caption text-text-primary">{formatTime(event.time, timezone, preferences)}</span>
      <Icon aria-hidden="true" size={18} strokeWidth={1.75} className="text-text-secondary" />
      <span className="text-caption text-text-secondary">{event.kind === "sunrise" ? "Sunrise" : "Sunset"}</span>
    </li>
  );
}
