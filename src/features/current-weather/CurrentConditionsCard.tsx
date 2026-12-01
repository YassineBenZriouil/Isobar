import { Card, DisplayValue } from "@/components/ui";
import { ConditionIcon, WindDirection } from "@/components/weather";
import { formatTemperature, formatWind } from "@/lib/format";
import type { CurrentConditions, DailyPoint } from "@/services/weather/models";
import type { Preferences } from "@/stores/preferences";
import { WindThreads } from "./WindThreads";

export interface CurrentConditionsCardProps {
  current: CurrentConditions;
  /** `daily[0]`, for today's high and low; undefined when the source has no daily data. */
  today: DailyPoint | undefined;
  preferences: Preferences;
}

/**
 * The hero: temperature first and largest, then condition, feels-like and today's range,
 * then wind as the one secondary reading worth showing at this size. Behind it all, the
 * wind itself: threads flowing the way it blows (`isolate` keeps the effect's `-z-10` above
 * the card's own background and below its label and content).
 */
export function CurrentConditionsCard({ current, today, preferences }: CurrentConditionsCardProps) {
  const temperature = formatTemperature(current.temperature, preferences);
  const feelsLike = formatTemperature(current.apparentTemperature, preferences);
  const high = formatTemperature(today?.temperatureMax ?? null, preferences, { withUnit: false });
  const low = formatTemperature(today?.temperatureMin ?? null, preferences, { withUnit: false });
  const wind = formatWind(current.windSpeed, preferences);
  const gusts = formatWind(current.windGusts, preferences);

  return (
    <Card label="Now" className="relative isolate overflow-hidden h-full">
      <WindThreads current={current} />
      <div className="relative flex flex-col gap-stack-xl md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-3 text-title text-text-primary">
            <ConditionIcon family={current.condition.family} isDay={current.condition.isDay} size="hero" />
            <span>{current.condition.description}</span>
          </p>
          <p className="mt-stack-md font-digit text-headline tabular-nums text-text-primary leading-none">
            <span className="sr-only">Temperature </span>
            <DisplayValue value={temperature} />
          </p>
          <p className="mt-stack-md text-body text-text-secondary tabular-nums">
            Feels like <DisplayValue value={feelsLike} />
          </p>
          <p className="mt-stack-xs text-body text-text-muted tabular-nums">
            <span>High </span>
            <span className="text-text-secondary">
              <DisplayValue value={high} />
            </span>
            <span aria-hidden="true"> · </span>
            <span>Low </span>
            <span className="text-text-secondary">
              <DisplayValue value={low} />
            </span>
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 md:text-right shrink-0">
          <div className="min-w-0">
            <dt className="text-label uppercase text-text-muted">Wind</dt>
            <dd className="mt-stack-xs flex items-center gap-2 md:justify-end text-value text-text-primary tabular-nums">
              <DisplayValue value={wind} />
              <WindDirection degrees={current.windDirection} showLabel className="text-text-secondary" />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-label uppercase text-text-muted">Gusts</dt>
            <dd className="mt-stack-xs text-value text-text-primary tabular-nums">
              <DisplayValue value={gusts} />
            </dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}
