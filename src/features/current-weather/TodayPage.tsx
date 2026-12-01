import { Page } from "@/components/layout";
import { Card, ErrorState, LoadingNotice, Skeleton, SourceNote, StaleNotice } from "@/components/ui";
import { AirQualitySummaryCard } from "@/features/air-quality";
import { DailyForecast, HourlyForecast } from "@/features/forecasts";
import { InsightsCard } from "@/features/insights";
import { formatTime } from "@/lib/format";
import { useAirQuality, useForecast } from "@/services/weather/hooks";
import { WeatherServiceError, type AirQualityBundle, type ForecastBundle, type GeoLocation } from "@/services/weather/models";
import { useLocations, usePreferences, type Preferences } from "@/stores";
import { ConditionDetailsCard } from "./ConditionDetailsCard";
import { CurrentConditionsCard } from "./CurrentConditionsCard";
import { forecastErrorCopy } from "./errorCopy";
import { useNow } from "./useNow";
import { useOnline } from "./useOnline";

function placeMeta(location: GeoLocation): string | null {
  const parts = [location.admin1, location.country].filter(
    (part, index, all): part is string => part !== null && part !== "" && all.indexOf(part) === index,
  );
  return parts.length === 0 ? null : parts.join(", ");
}

/** Route `/`: the active place's current conditions, insights and forecasts. */
export function TodayPage() {
  const { active } = useLocations();
  const { preferences, setPreference } = usePreferences();
  const forecastQuery = useForecast(active, { days: preferences.forecastDays });
  const airQualityQuery = useAirQuality(active);
  const online = useOnline();
  const now = useNow();

  const forecast = forecastQuery.data;
  const timezone = forecast?.timezone ?? active.timezone ?? "UTC";

  const metaParts = [
    placeMeta(active),
    `${formatTime(now, timezone, preferences)} local time`,
    forecast ? `Updated ${formatTime(forecast.provenance.fetchedAt, timezone, preferences)}` : null,
  ].filter((part): part is string => part !== null);

  let body;
  if (forecast) {
    const staleReason = !online ? "offline" : forecastQuery.isError ? "refresh-failed" : null;
    body = (
      <TodayContent
        forecast={forecast}
        airQuality={airQualityQuery.data}
        staleReason={staleReason}
        updatingDays={forecastQuery.isPlaceholderData && forecastQuery.isFetching}
        onDaysChange={(days) => {
          setPreference("forecastDays", days);
        }}
        now={now}
        preferences={preferences}
      />
    );
  } else if (forecastQuery.isError) {
    const kind = forecastQuery.error instanceof WeatherServiceError ? forecastQuery.error.kind : null;
    const copy = forecastErrorCopy(kind, online);
    body = (
      <Card>
        <ErrorState
          title={copy.title}
          body={copy.body}
          onRetry={() => {
            void forecastQuery.refetch();
          }}
          retrying={forecastQuery.isFetching}
        />
      </Card>
    );
  } else {
    body = <TodaySkeleton placeName={active.name} />;
  }

  return (
    <Page width="dashboard" title={active.name} meta={metaParts.join(" · ")}>
      {body}
    </Page>
  );
}

interface TodayContentProps {
  forecast: ForecastBundle;
  airQuality: AirQualityBundle | undefined;
  staleReason: "offline" | "refresh-failed" | null;
  updatingDays: boolean;
  onDaysChange: (days: Preferences["forecastDays"]) => void;
  now: number;
  preferences: Preferences;
}

/**
 * Desktop (from 1024px, where the column is wide enough for two tracks): the hero beside the
 * insights, hourly across the full width, then daily beside details and air quality.
 * Narrower: one column in reading order.
 */
function TodayContent({
  forecast,
  airQuality,
  staleReason,
  updatingDays,
  onDaysChange,
  now,
  preferences,
}: TodayContentProps) {
  const today = forecast.daily[0];
  const hasHourly = forecast.hourly.length > 0;
  const hasDaily = forecast.daily.length > 0;

  return (
    <div className="flex flex-col gap-stack-lg">
      {staleReason !== null && (
        <StaleNotice fetchedAt={forecast.provenance.fetchedAt} timezone={forecast.timezone} reason={staleReason} />
      )}

      <div className="grid grid-cols-1 gap-stack-lg lg:grid-cols-12">
        <div className={forecast.isFallback ? "lg:col-span-12" : "lg:col-span-7"}>
          <CurrentConditionsCard current={forecast.current} today={today} preferences={preferences} />
        </div>
        {!forecast.isFallback && (
          <InsightsCard
            className="lg:col-span-5"
            forecast={forecast}
            airQuality={airQuality}
            now={now}
            preferences={preferences}
          />
        )}

        {forecast.isFallback || (!hasHourly && !hasDaily) ? (
          <Card label="Forecast" className="lg:col-span-12">
            <p className="text-title text-text-primary">Hourly and daily forecasts aren't available right now.</p>
            <p className="mt-stack-xs text-body text-text-muted max-w-[460px]">
              {forecast.isFallback
                ? "The main forecast source didn't respond, so these are current conditions from a backup source that doesn't provide forecasts. Sunrise, sunset and today's high and low come from the forecast too."
                : "The forecast source sent current conditions only. Try again later."}
            </p>
          </Card>
        ) : (
          <>
            {hasHourly && (
              <HourlyForecast
                className="lg:col-span-12"
                hourly={forecast.hourly}
                daily={forecast.daily}
                timezone={forecast.timezone}
                preferences={preferences}
              />
            )}
            {hasDaily && (
              <DailyForecast
                className="lg:col-span-7"
                daily={forecast.daily}
                timezone={forecast.timezone}
                preferences={preferences}
                currentTemperature={forecast.current.temperature}
                onDaysChange={onDaysChange}
                updating={updatingDays}
              />
            )}
          </>
        )}

        <div className="flex min-w-0 flex-col gap-stack-lg lg:col-span-5">
          <ConditionDetailsCard
            current={forecast.current}
            today={today}
            timezone={forecast.timezone}
            preferences={preferences}
          />
          <AirQualitySummaryCard />
        </div>
      </div>

      <SourceNote provenance={forecast.provenance} isFallback={forecast.isFallback} />
    </div>
  );
}

/** Holds the final layout while the first forecast loads; static blocks, no shimmer. */
function TodaySkeleton({ placeName }: { placeName: string }) {
  return (
    <div className="flex flex-col gap-stack-lg">
      <LoadingNotice>Loading forecast for {placeName}…</LoadingNotice>
      <div aria-hidden="true" className="grid grid-cols-1 gap-stack-lg lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-stack-md h-8 w-24" />
          <Skeleton className="mt-stack-md h-4 w-40" />
        </Card>
        <Card className="lg:col-span-5">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-stack-sm h-4 w-full" />
          <Skeleton className="mt-stack-lg h-4 w-40" />
        </Card>
        <Card className="lg:col-span-12">
          <Skeleton className="h-48 w-full" />
        </Card>
        <Card className="lg:col-span-7">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="mt-stack-md first:mt-0 h-6 w-full" />
          ))}
        </Card>
        <Card className="lg:col-span-5">
          <Skeleton className="h-32 w-full" />
        </Card>
      </div>
    </div>
  );
}
