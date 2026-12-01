import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Card, EmptyState, ErrorState, LoadingNotice, Meter, StaleNotice } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { describeQueryError, staleReason } from "@/lib/queryCopy";
import { useOnline } from "@/lib/useOnline";
import { useAirQuality } from "@/services/weather/hooks";
import type { GeoLocation } from "@/services/weather/models";
import { useLocations } from "@/stores";
import { defaultStandard, STANDARD_SHORT_NAMES } from "./airQuality";

export interface AirQualitySummaryCardProps {
  /** Defaults to the active location. */
  location?: GeoLocation;
  className?: string;
}

/** Compact air quality reading for the Today page, with a link to the Air page. */
export function AirQualitySummaryCard({ location, className }: AirQualitySummaryCardProps) {
  const { active } = useLocations();
  const place = location ?? active;
  const query = useAirQuality(place);
  const standard = defaultStandard(place);

  const detailsLink = (
    <Link
      to="/air"
      className="inline-flex items-center gap-1 min-h-touch-target md:min-h-0 px-1 text-button-ghost text-text-muted hover:text-text-primary rounded-chip transition-colors duration-(--ybz-motion-duration-hover) ease-standard"
    >
      Details
      <ChevronRight aria-hidden="true" size={14} strokeWidth={1.75} />
      <span className="sr-only"> about air quality</span>
    </Link>
  );

  return (
    <Card label="Air quality" actions={detailsLink} className={className}>
      <SummaryBody query={query} standard={standard} />
    </Card>
  );
}

function SummaryBody({
  query,
  standard,
}: {
  query: ReturnType<typeof useAirQuality>;
  standard: ReturnType<typeof defaultStandard>;
}) {
  const online = useOnline();
  const { data, error } = query;

  if (data === undefined) {
    if (error !== null) {
      const copy = describeQueryError(error, "air quality data", online);
      return (
        <ErrorState
          title={copy.title}
          body={copy.body}
          onRetry={() => {
            void query.refetch();
          }}
          retrying={query.isFetching}
        />
      );
    }
    return <LoadingNotice>Loading air quality…</LoadingNotice>;
  }

  const reading = data[standard];
  const name = STANDARD_SHORT_NAMES[standard];
  const stale = staleReason({ online, isError: query.isError, hasData: true });

  if (reading.value === null) {
    return (
      <EmptyState
        title="Air quality isn't available"
        body={`The ${name} has no value for this place at the moment.`}
      />
    );
  }

  const value = formatNumber(reading.value);
  const category = reading.category;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-display-mobile md:text-display text-text-primary tabular-nums">{value}</p>
        {category !== null && <p className="text-value text-text-secondary text-right">{category}</p>}
      </div>
      <Meter
        label={name}
        value={reading.value}
        max={reading.scaleMax}
        valueText={category === null ? value : `${value} · ${category}`}
      />
      {stale !== null && <StaleNotice fetchedAt={data.provenance.fetchedAt} timezone={data.timezone} reason={stale} />}
    </div>
  );
}
