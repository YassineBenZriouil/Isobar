import { Card } from "@/components/ui";
import { formatNumber, NOT_AVAILABLE, NOT_AVAILABLE_TEXT } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { PollutantId } from "@/services/weather/models";
import { compareWithGuideline, POLLUTANTS, WHO_GUIDELINES, type GuidelineStatus } from "./airQuality";

const STATUS_TEXT: Record<GuidelineStatus, string> = {
  above: "Above guideline",
  "at-or-below": "Within guideline",
  unknown: "Not available",
};

const th = "py-2 px-3 text-label uppercase text-text-muted font-medium";
const td = "py-2 px-3 align-top";

function formatConcentration(value: number | null): string {
  return formatNumber(value, value !== null && value < 10 ? 1 : 0);
}

/**
 * Phone layout: one stacked row per pollutant, so the value, the guideline and the comparison
 * are all visible without scrolling sideways. The table takes over from `md`.
 */
function PollutantList({ pollutants }: { pollutants: Record<PollutantId, number | null> }) {
  return (
    <ul className="md:hidden flex flex-col text-text-secondary tabular-nums" aria-label="Pollutants against WHO guideline levels">
      {POLLUTANTS.map((p) => {
        const value = pollutants[p.id];
        const guideline = WHO_GUIDELINES[p.id];
        const status = compareWithGuideline(p.id, value);
        const display = formatConcentration(value);
        return (
          <li key={p.id} className="py-3 border-b border-border-subtle last:border-b-0 first:pt-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body text-text-primary">
                <span aria-hidden="true">{p.name}</span>
                <span className="sr-only">{p.spokenName}</span>
              </span>
              <span className="text-value text-text-primary text-right">
                {display === NOT_AVAILABLE ? (
                  <>
                    <span aria-hidden="true" className="text-text-muted">
                      {NOT_AVAILABLE}
                    </span>
                    <span className="sr-only">{NOT_AVAILABLE_TEXT}</span>
                  </>
                ) : (
                  <>
                    {display} <span className="text-caption text-text-muted">µg/m³</span>
                  </>
                )}
              </span>
            </div>
            <p className="mt-1 text-caption text-text-muted">
              WHO guideline {formatNumber(guideline.value)} µg/m³, {guideline.averaging}
            </p>
            <p className={cn("mt-1 text-caption", status === "above" ? "font-semibold text-text-primary" : "text-text-muted")}>
              {STATUS_TEXT[status]}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Current concentrations next to the WHO 2021 short-term guideline levels. */
export function PollutantTable({ pollutants }: { pollutants: Record<PollutantId, number | null> }) {
  const aboveCount = POLLUTANTS.filter((p) => compareWithGuideline(p.id, pollutants[p.id]) === "above").length;
  return (
    <Card label="Pollutants">
      <p className="text-body text-text-muted mb-3">
        {aboveCount === 0
          ? "No pollutant is above its WHO guideline level at the moment."
          : `${aboveCount} of ${POLLUTANTS.length} pollutants ${aboveCount === 1 ? "is" : "are"} above the WHO guideline level.`}
      </p>
      <PollutantList pollutants={pollutants} />
      <div className="hidden md:block -mx-3">
        <table className="w-full text-[0.8rem] text-text-secondary tabular-nums border-collapse">
          <caption className="sr-only">
            Current pollutant concentrations compared with WHO 2021 guideline levels, in micrograms per cubic metre
          </caption>
          <thead>
            <tr className="border-b border-border-subtle">
              <th scope="col" className={cn(th, "text-left")}>
                Pollutant
              </th>
              <th scope="col" className={cn(th, "text-right")}>
                Now <span className="normal-case tracking-normal">(µg/m³)</span>
              </th>
              <th scope="col" className={cn(th, "text-right")}>
                WHO guideline <span className="normal-case tracking-normal">(µg/m³)</span>
              </th>
              <th scope="col" className={cn(th, "text-left")}>
                Comparison
              </th>
            </tr>
          </thead>
          <tbody>
            {POLLUTANTS.map((p) => {
              const value = pollutants[p.id];
              const guideline = WHO_GUIDELINES[p.id];
              const status = compareWithGuideline(p.id, value);
              const display = formatConcentration(value);
              return (
                <tr key={p.id} className="border-b border-border-subtle last:border-b-0">
                  <th scope="row" className={cn(td, "text-left font-normal text-text-primary")}>
                    <span aria-hidden="true">{p.name}</span>
                    <span className="sr-only">{p.spokenName}</span>
                  </th>
                  <td className={cn(td, "text-right")}>
                    {display === NOT_AVAILABLE ? (
                      <>
                        <span aria-hidden="true" className="text-text-muted">
                          {NOT_AVAILABLE}
                        </span>
                        <span className="sr-only">{NOT_AVAILABLE_TEXT}</span>
                      </>
                    ) : (
                      display
                    )}
                  </td>
                  <td className={cn(td, "text-right")}>
                    {formatNumber(guideline.value)}
                    <span className="block text-caption text-text-muted">{guideline.averaging}</span>
                  </td>
                  <td
                    className={cn(
                      td,
                      status === "above" ? "font-semibold text-text-primary" : "text-text-muted",
                    )}
                  >
                    {STATUS_TEXT[status]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-caption text-text-muted">
        Reference values are the WHO global air quality guidelines (2021). They apply to averages over 8 or 24 hours;
        the current hourly value is an indication.
      </p>
    </Card>
  );
}
