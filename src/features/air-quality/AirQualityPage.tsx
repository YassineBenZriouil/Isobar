import { useState } from "react";
import { Page } from "@/components/layout";
import { Card, ErrorState, LoadingNotice, SourceNote, StaleNotice } from "@/components/ui";
import { formatTime } from "@/lib/format";
import { useAirQuality, useForecast } from "@/services/weather/hooks";
import type { AqiStandard, GeoLocation } from "@/services/weather/models";
import { useLocations, usePreferences } from "@/stores";
import { defaultStandard } from "./airQuality";
import { AqiTrendCard } from "./AqiTrendCard";
import { IndexCard, PollenCard, UvCard } from "./EnvironmentCards";
import { PollutantTable } from "./PollutantTable";
import { errorCopy, staleReason } from "./queryState";

function placeName(location: GeoLocation): string {
  return location.country === null ? location.name : `${location.name}, ${location.country}`;
}

export function AirQualityPage() {
  const { active } = useLocations();
  // Keyed by place so the standard resets to the place's default when the place changes.
  return <AirQualityContent key={active.id} location={active} />;
}

function AirQualityContent({ location }: { location: GeoLocation }) {
  const { preferences } = usePreferences();
  const query = useAirQuality(location);
  const forecast = useForecast(location, { days: preferences.forecastDays });
  const [standard, setStandard] = useState<AqiStandard>(() => defaultStandard(location));
  const { data, error } = query;

  const meta =
    data === undefined
      ? placeName(location)
      : `${placeName(location)} · ${formatTime(data.time, data.timezone, preferences)} · ${data.timezone}`;

  if (data === undefined) {
    return (
      <Page title="Air quality" meta={meta} width="dashboard">
        <Card>
          {error !== null ? (
            <ErrorState
              {...errorCopy(error.kind, "air quality data")}
              onRetry={() => {
                void query.refetch();
              }}
              retrying={query.isFetching}
            />
          ) : (
            <LoadingNotice>Loading air quality…</LoadingNotice>
          )}
        </Card>
      </Page>
    );
  }

  const stale = staleReason(query);
  const todayMax = forecast.data?.daily[0]?.uvIndexMax ?? null;

  return (
    <Page title="Air quality" meta={meta} width="dashboard">
      {stale !== null && (
        <StaleNotice className="mb-4" fetchedAt={data.provenance.fetchedAt} timezone={data.timezone} reason={stale} />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <IndexCard reading={data[standard]} standard={standard} onStandardChange={setStandard} />
        <UvCard current={data.uvIndex} todayMax={todayMax} />
        <div className="md:col-span-2 min-w-0">
          <PollutantTable pollutants={data.pollutants} />
        </div>
        <div className="md:col-span-2 min-w-0">
          <AqiTrendCard hourly={data.hourly} standard={standard} timezone={data.timezone} />
        </div>
        <div className="md:col-span-2 min-w-0">
          <PollenCard pollen={data.pollen} />
        </div>
      </div>
      <SourceNote className="mt-6" provenance={data.provenance} />
    </Page>
  );
}
