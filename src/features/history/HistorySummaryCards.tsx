import { Card, DataRow } from "@/components/ui";
import { formatDay, formatNumber, formatPrecipitation, formatTemperature, formatWind, NOT_AVAILABLE } from "@/lib/format";
import type { HistoricalDay } from "@/services/weather/models";
import type { Preferences } from "@/stores";
import { KindTag } from "./HistoryCharts";
import { FAMILY_LABELS, type DayValue, type HistorySummary } from "./historyStats";

function onDay(value: string, day: DayValue | null, timezone: string): string {
  if (day === null || value === NOT_AVAILABLE) return NOT_AVAILABLE;
  return `${value} · ${formatDay(day.time, timezone, { withDate: true })}`;
}

export function SummaryFiguresCard({
  summary,
  timezone,
  preferences,
}: {
  summary: HistorySummary;
  timezone: string;
  preferences: Preferences;
}) {
  const total = formatPrecipitation(summary.totalPrecipitation, preferences);
  return (
    <Card label="Summary" actions={<KindTag kind="Observed" />}>
      <div className="flex flex-col gap-2">
        <DataRow label="Days" value={formatNumber(summary.dayCount)} />
        <DataRow label="Mean high" value={formatTemperature(summary.meanHigh, preferences)} />
        <DataRow label="Mean low" value={formatTemperature(summary.meanLow, preferences)} />
        <DataRow
          label="Warmest day"
          value={onDay(formatTemperature(summary.warmestDay?.value ?? null, preferences), summary.warmestDay, timezone)}
        />
        <DataRow
          label="Coldest night"
          value={onDay(
            formatTemperature(summary.coldestNight?.value ?? null, preferences),
            summary.coldestNight,
            timezone,
          )}
        />
        <DataRow label="Total precipitation" value={total} />
        <DataRow
          label="Wettest day"
          value={
            summary.wettestDay === null
              ? summary.totalPrecipitation === null
                ? NOT_AVAILABLE
                : "No precipitation"
              : onDay(formatPrecipitation(summary.wettestDay.value, preferences), summary.wettestDay, timezone)
          }
        />
        <DataRow
          label="Windiest day"
          value={onDay(formatWind(summary.windiestDay?.value ?? null, preferences), summary.windiestDay, timezone)}
        />
      </div>
      {summary.missingPrecipitationDays > 0 && summary.totalPrecipitation !== null && (
        <p className="mt-3 text-caption text-text-muted">
          {summary.missingPrecipitationDays} {summary.missingPrecipitationDays === 1 ? "day has" : "days have"} no
          precipitation value and {summary.missingPrecipitationDays === 1 ? "is" : "are"} left out of the total.
        </p>
      )}
    </Card>
  );
}

/** Days per condition family as a ranked list with bar lengths. */
export function ConditionCountsCard({ summary }: { summary: HistorySummary }) {
  const top = summary.conditionCounts[0]?.count ?? 0;
  return (
    <Card label="Days by condition" actions={<KindTag kind="Observed" />}>
      {summary.conditionCounts.length === 0 ? (
        <p className="text-body text-text-muted">No days in this range.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {summary.conditionCounts.map(({ family, count }) => (
            <li key={family} className="min-w-0">
              <div className="flex justify-between gap-3 text-body tabular-nums">
                <span className="text-text-secondary">{FAMILY_LABELS[family]}</span>
                <span className="text-text-primary">
                  {count} {count === 1 ? "day" : "days"}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-full overflow-hidden bg-surface-chrome border border-border-subtle rounded-pill"
              >
                <div className="h-full bg-text-primary rounded-pill" style={{ width: `${top === 0 ? 0 : (count / top) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-caption text-text-muted">Each day counts once, by its main condition.</p>
    </Card>
  );
}

const th = "py-2 px-3 text-label uppercase text-text-muted font-medium";
const td = "py-2 px-3";

/** Every day of the range, for screen readers and precise reading. Collapsed by default. */
export function HistoryTable({
  days,
  timezone,
  preferences,
}: {
  days: readonly HistoricalDay[];
  timezone: string;
  preferences: Preferences;
}) {
  return (
    <details className="group bg-surface-card border border-border-subtle rounded-card-mobile md:rounded-card min-w-0">
      <summary className="cursor-pointer list-none flex items-center justify-between gap-3 min-h-touch-target px-card-padding-mobile md:px-card-padding py-3 text-label uppercase text-text-muted hover:text-text-primary rounded-card-mobile md:rounded-card">
        <span>Data table · Observed</span>
        <span className="text-caption normal-case tracking-normal group-open:hidden">Show</span>
        <span className="text-caption normal-case tracking-normal hidden group-open:inline">Hide</span>
      </summary>
      <p className="md:hidden px-card-padding-mobile pb-2 text-caption text-text-muted" aria-hidden="true">
        Scroll sideways for every column →
      </p>
      {/* Focusable so keyboard users can scroll it; on phones the seven columns are wider than the card. */}
      <div
        role="region"
        aria-label="Observed daily values, scrollable"
        tabIndex={0}
        className="overflow-x-auto mx-card-padding-mobile md:mx-card-padding mb-card-padding-mobile md:mb-card-padding rounded-control outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <table className="w-full min-w-[36rem] text-[0.8rem] text-text-secondary tabular-nums border-collapse">
          <caption className="sr-only">Observed daily values</caption>
          <thead>
            <tr className="border-b border-border-subtle">
              <th scope="col" className={`${th} text-left`}>
                Date
              </th>
              <th scope="col" className={`${th} text-right`}>
                High
              </th>
              <th scope="col" className={`${th} text-right`}>
                Low
              </th>
              <th scope="col" className={`${th} text-right`}>
                Precipitation
              </th>
              <th scope="col" className={`${th} text-right`}>
                Max wind
              </th>
              <th scope="col" className={`${th} text-right`}>
                Max gust
              </th>
              <th scope="col" className={`${th} text-left`}>
                Condition
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date} className="border-b border-border-subtle last:border-b-0">
                <th scope="row" className={`${td} text-left font-normal text-text-primary whitespace-nowrap`}>
                  {formatDay(d.time, timezone, { withDate: true })}
                </th>
                <td className={`${td} text-right`}>{cell(formatTemperature(d.temperatureMax, preferences))}</td>
                <td className={`${td} text-right`}>{cell(formatTemperature(d.temperatureMin, preferences))}</td>
                <td className={`${td} text-right`}>{cell(formatPrecipitation(d.precipitationSum, preferences))}</td>
                <td className={`${td} text-right`}>{cell(formatWind(d.windSpeedMax, preferences))}</td>
                <td className={`${td} text-right`}>{cell(formatWind(d.windGustsMax, preferences))}</td>
                <td className={`${td} text-left`}>{FAMILY_LABELS[d.condition.family]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function cell(value: string) {
  return value === NOT_AVAILABLE ? (
    <>
      <span aria-hidden="true" className="text-text-muted">
        {NOT_AVAILABLE}
      </span>
      <span className="sr-only">not available</span>
    </>
  ) : (
    value
  );
}
