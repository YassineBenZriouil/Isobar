import { useId, useState, type ReactNode, type SubmitEvent } from "react";
import { Page } from "@/components/layout";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingNotice,
  SegmentedControl,
  Select,
  SourceNote,
  StaleNotice,
  TextField,
} from "@/components/ui";
import { usePageMeta } from "@/features/air-quality";
import { describeQueryError, staleReason } from "@/lib/queryCopy";
import { useOnline } from "@/lib/useOnline";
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

type RangeMode = RangePreset | "custom";

const MODE_OPTIONS: readonly { value: RangeMode; label: string }[] = [
  ...RANGE_PRESETS.map(({ value, label }) => ({ value, label })),
  { value: "custom", label: "Custom" },
];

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
  const meta = usePageMeta(location, query.data?.timezone ?? null, query.data?.provenance.fetchedAt ?? null);

  const changeMode = (next: RangeMode) => {
    if (next === "custom") setCustom(range);
    setMode(next);
  };

  return (
    <Page title="History" meta={meta} width="dashboard">
      <div className="flex flex-col gap-4">
        <Card label="Range">
          {/* Five options do not fit a phone-width track, so phones get the native picker (as on the Map page). */}
          <div className="hidden md:block">
            <SegmentedControl<RangeMode> label="Date range" options={MODE_OPTIONS} value={mode} onChange={changeMode} />
          </div>
          <Select
            className="md:hidden"
            label="Date range"
            hideLabel
            value={mode}
            onChange={(event) => {
              const next = MODE_OPTIONS.find((option) => option.value === event.target.value);
              if (next) changeMode(next.value);
            }}
          >
            {MODE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          {mode === "custom" && (
            <CustomRangeForm
              initial={custom}
              latest={latest}
              onApply={(next) => {
                setCustom(next);
              }}
            />
          )}
          <p className="mt-4 text-body text-text-secondary tabular-nums">
            {formatIsoDate(range.startDate)} to {formatIsoDate(range.endDate)}
          </p>
          <p className="mt-1 text-body text-text-muted">
            Observed data ends on {formatIsoDate(latest)}. Recent days are added as the archive updates.
          </p>
        </Card>
        <HistoryResults
          query={query}
          requested={range}
          latest={latest}
          preferences={preferences}
          comparison={<ForecastComparisonCard location={location} preferences={preferences} />}
        />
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
  comparison,
}: {
  query: ReturnType<typeof useHistory>;
  requested: DateRange;
  latest: string;
  preferences: Preferences;
  /** The forecast comparison card, placed before the data table and the source note. */
  comparison: ReactNode;
}) {
  const online = useOnline();
  const { data, error } = query;
  if (data === undefined) {
    let state;
    if (error === null) {
      state = <LoadingNotice>Loading observed history…</LoadingNotice>;
    } else if (error.kind === "not-found") {
      // The one override of the shared copy: it can say which dates are covered.
      state = (
        <EmptyState
          title="No observed data for these dates yet"
          body={`Observed data ends on ${formatIsoDate(latest)}. Choose a range that ends on or before that day.`}
        />
      );
    } else {
      state = (
        <ErrorState
          {...describeQueryError(error, "observed history", online)}
          onRetry={() => {
            void query.refetch();
          }}
          retrying={query.isFetching}
        />
      );
    }
    return (
      <>
        <Card>{state}</Card>
        {comparison}
      </>
    );
  }
  return (
    <HistoryData
      bundle={data}
      requested={requested}
      stale={staleReason({ online, isError: query.isError, hasData: true })}
      preferences={preferences}
      comparison={comparison}
    />
  );
}

function HistoryData({
  bundle,
  requested,
  stale,
  preferences,
  comparison,
}: {
  bundle: HistoryBundle;
  requested: DateRange;
  stale: ReturnType<typeof staleReason>;
  preferences: Preferences;
  comparison: ReactNode;
}) {
  const { days, timezone } = bundle;
  const clamped = bundle.endDate !== requested.endDate || bundle.startDate !== requested.startDate;

  if (days.length === 0) {
    return (
      <>
        <Card>
          <EmptyState title="No observed days in this range" body="Choose a longer or earlier range." />
        </Card>
        {comparison}
      </>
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
      {comparison}
      <HistoryTable days={days} timezone={timezone} preferences={preferences} />
      <SourceNote provenance={bundle.provenance} />
      <p className="-mt-2 text-caption text-text-muted">{bundle.provenance.product}. Observed values are reanalysis of measurements, not forecasts.</p>
    </>
  );
}
