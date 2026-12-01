import { useState } from "react";
import { Page } from "@/components/layout";
import { Card, ErrorState, LoadingNotice, SourceNote, StaleNotice } from "@/components/ui";
import { formatTime } from "@/lib/format";
import { describeQueryError, staleReason } from "@/lib/queryCopy";
import { useOnline } from "@/lib/useOnline";
import { useAirQuality, useForecast } from "@/services/weather/hooks";
import type { AqiStandard, GeoLocation } from "@/services/weather/models";
import { useLocations, usePreferences } from "@/stores";
import { defaultStandard } from "./airQuality";
import { AqiTrendCard } from "./AqiTrendCard";
import { IndexCard, PollenCard, UvCard } from "./EnvironmentCards";
import { PollutantTable } from "./PollutantTable";
import { usePageMeta } from "@/lib/pageMeta";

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
  const online = useOnline();
  const { data, error } = query;
  const meta = usePageMeta(location, data?.timezone ?? null, data?.provenance.fetchedAt ?? null);

  if (data === undefined) {
    return (
      <Page title="Air quality" meta={meta} width="dashboard">
        <Card>
          {error !== null ? (
            <ErrorState
              {...describeQueryError(error, "air quality data", online)}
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

  const stale = staleReason({ online, isError: query.isError, hasData: true });
  const todayMax = forecast.data?.daily[0]?.uvIndexMax ?? null;

  return (
    <Page title="Air quality" meta={meta} width="dashboard">
      {stale !== null && (
        <StaleNotice className="mb-4" fetchedAt={data.provenance.fetchedAt} timezone={data.timezone} reason={stale} />
      )}
      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <IndexCard
          reading={data[standard]}
          readingTime={formatTime(data.time, data.timezone, preferences)}
          standard={standard}
          onStandardChange={setStandard}
        />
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
