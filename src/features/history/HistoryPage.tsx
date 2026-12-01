import { useId, useState, type SubmitEvent } from "react";
import { Page } from "@/components/layout";
import { Button, Card, EmptyState, ErrorState, LoadingNotice, SegmentedControl, SourceNote, StaleNotice, TextField } from "@/components/ui";
import { ARCHIVE_FIRST_DATE, latestArchiveDate, useHistory } from "@/services/weather/hooks";
import type { GeoLocation, HistoryBundle } from "@/services/weather/models";
import { useLocations, usePreferences, type Preferences } from "@/stores";
import { formatIsoDate } from "./dates";
import { ForecastComparisonCard } from "./ForecastComparisonCard";
import { PrecipitationChart, TemperatureChart, WindChart } from "./HistoryCharts";
import {
  presetRange,
  RANGE_PRESETS,
  rangeProblemMessage,
  validateRange,
  type DateRange,
  type RangePreset,
} from "./historyRange";
import { summariseHistory } from "./historyStats";
import { ConditionCountsCard, HistoryTable, SummaryFiguresCard } from "./HistorySummaryCards";
import { errorCopy, staleReason } from "./queryState";

type RangeMode = RangePreset | "custom";

const MODE_OPTIONS: readonly { value: RangeMode; label: string }[] = [
  ...RANGE_PRESETS.map(({ value, label }) => ({ value, label })),
  { value: "custom", label: "Custom" },
];

function placeName(location: GeoLocation): string {
  return location.country === null ? location.name : `${location.name}, ${location.country}`;
}

export function HistoryPage() {
  const { active } = useLocations();
  return <HistoryContent key={active.id} location={active} />;
}

function HistoryContent({ location }: { location: GeoLocation }) {
  const { preferences } = usePreferences();
  const latest = latestArchiveDate(location.timezone);
  const [mode, setMode] = useState<RangeMode>("30d");
  const [custom, setCustom] = useState<DateRange>(() => presetRange("30d", latest));

  const range = mode === "custom" ? custom : presetRange(mode, latest);
  const query = useHistory(location, range);

  return (
    <Page
      title="History"
      meta={`${placeName(location)} · ${formatIsoDate(range.startDate)} to ${formatIsoDate(range.endDate)}`}
      width="dashboard"
    >
      <div className="flex flex-col gap-4">
        <Card label="Range">
          <SegmentedControl<RangeMode>
            label="Date range"
            options={MODE_OPTIONS}
            value={mode}
            onChange={(next) => {
              if (next === "custom") setCustom(range);
              setMode(next);
            }}
            className="overflow-x-auto"
          />
          {mode === "custom" && (
            <CustomRangeForm
              initial={custom}
              latest={latest}
              onApply={(next) => {
                setCustom(next);
              }}
            />
          )}
          <p className="mt-4 text-body text-text-muted">
            Observed data ends on {formatIsoDate(latest)}. Recent days are added as the archive updates.
          </p>
        </Card>
        <HistoryResults query={query} requested={range} latest={latest} preferences={preferences} />
        <ForecastComparisonCard location={location} preferences={preferences} />
      </div>
    </Page>
  );
}

function CustomRangeForm({
  initial,
  latest,
  onApply,
}: {
  initial: DateRange;
  latest: string;
  onApply: (range: DateRange) => void;
}) {
  const [draft, setDraft] = useState<DateRange>(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const problemId = useId();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateRange(draft, { first: ARCHIVE_FIRST_DATE, latest });
    if (found !== null) {
      setProblem(rangeProblemMessage(found, { first: formatIsoDate(ARCHIVE_FIRST_DATE), latest: formatIsoDate(latest) }));
      return;
    }
    setProblem(null);
    onApply(draft);
  };

  return (
    <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <TextField
          label="Start date"
          type="date"
          min={ARCHIVE_FIRST_DATE}
          max={latest}
          value={draft.startDate}
          aria-describedby={problem === null ? undefined : problemId}
          aria-invalid={problem !== null || undefined}
          onChange={(event) => {
            setDraft({ ...draft, startDate: event.currentTarget.value });
          }}
        />
        <TextField
          label="End date"
          type="date"
          min={ARCHIVE_FIRST_DATE}
          max={latest}
          value={draft.endDate}
          aria-describedby={problem === null ? undefined : problemId}
          aria-invalid={problem !== null || undefined}
          onChange={(event) => {
            setDraft({ ...draft, endDate: event.currentTarget.value });
          }}
        />
        <Button type="submit" className="min-h-touch-target md:min-h-control">
          Show range
        </Button>
      </div>
      {problem !== null && (
        <p id={problemId} role="alert" className="text-body text-error-text">
          {problem}
        </p>
      )}
    </form>
  );
}

function HistoryResults({
  query,
  requested,
  latest,
  preferences,
}: {
  query: ReturnType<typeof useHistory>;
  requested: DateRange;
  latest: string;
  preferences: Preferences;
}) {
  const { data, error } = query;
  if (data === undefined) {
    if (error === null) {
      return (
        <Card>
          <LoadingNotice>Loading observed history…</LoadingNotice>
        </Card>
      );
    }
    if (error.kind === "not-found") {
      return (
        <Card>
          <EmptyState
            title="No observed data for these dates yet"
            body={`Observed data ends on ${formatIsoDate(latest)}. Choose a range that ends on or before that day.`}
          />
        </Card>
      );
    }
    return (
      <Card>
        <ErrorState
          {...errorCopy(error.kind, "observed history")}
          onRetry={() => {
            void query.refetch();
          }}
          retrying={query.isFetching}
        />
      </Card>
    );
  }
  return <HistoryData bundle={data} requested={requested} stale={staleReason(query)} preferences={preferences} />;
}

function HistoryData({
  bundle,
  requested,
  stale,
  preferences,
}: {
  bundle: HistoryBundle;
  requested: DateRange;
  stale: ReturnType<typeof staleReason>;
  preferences: Preferences;
}) {
  const { days, timezone } = bundle;
  const clamped = bundle.endDate !== requested.endDate || bundle.startDate !== requested.startDate;

  if (days.length === 0) {
    return (
      <Card>
        <EmptyState title="No observed days in this range" body="Choose a longer or earlier range." />
      </Card>
    );
  }

  const summary = summariseHistory(days);
  const chartProps = { days, summary, timezone, preferences };
  return (
    <>
      {stale !== null && <StaleNotice fetchedAt={bundle.provenance.fetchedAt} timezone={timezone} reason={stale} />}
      {clamped && (
        <p role="status" className="text-body text-text-muted">
          Showing {formatIsoDate(bundle.startDate)} to {formatIsoDate(bundle.endDate)}, the part of the range the
          archive covers.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <SummaryFiguresCard summary={summary} timezone={timezone} preferences={preferences} />
        <ConditionCountsCard summary={summary} />
        <div className="md:col-span-2 min-w-0">
          <TemperatureChart {...chartProps} />
        </div>
        <PrecipitationChart {...chartProps} />
        <WindChart {...chartProps} />
      </div>
      <HistoryTable days={days} timezone={timezone} preferences={preferences} />
      <SourceNote provenance={bundle.provenance} />
      <p className="-mt-2 text-caption text-text-muted">{bundle.provenance.product}. Observed values are reanalysis of measurements, not forecasts.</p>
    </>
  );
}
