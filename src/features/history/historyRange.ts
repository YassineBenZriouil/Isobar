/**
 * Date-range logic for the History page. Dates are local calendar dates at the location,
 * "YYYY-MM-DD", compared as strings (which sorts correctly for that format).
 */

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Longest custom range: one year, plus one day so a leap year fits. */
export const MAX_RANGE_DAYS = 366;

export type RangePreset = "7d" | "30d" | "90d" | "1y";

export const RANGE_PRESETS: readonly { value: RangePreset; label: string; days: number }[] = [
  { value: "7d", label: "7 days", days: 7 },
  { value: "30d", label: "30 days", days: 30 },
  { value: "90d", label: "90 days", days: 90 },
  { value: "1y", label: "1 year", days: 365 },
];

export interface DateRange {
  startDate: string;
  endDate: string;
}

/** True for a real calendar date in "YYYY-MM-DD" form (rejects 2026-02-30). */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Number of days in an inclusive range. */
export function daysInRange(startDate: string, endDate: string): number {
  return Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / DAY_MS) + 1;
}

/** The same calendar date one year earlier; 29 February becomes 28 February. */
export function sameDateLastYear(isoDate: string): string {
  const year = Number(isoDate.slice(0, 4)) - 1;
  const monthDay = isoDate.slice(5);
  const candidate = `${String(year).padStart(4, "0")}-${monthDay}`;
  return isIsoDate(candidate) ? candidate : `${String(year).padStart(4, "0")}-02-28`;
}

/** A preset range ending on `latest` (the newest archive date), inclusive. */
export function presetRange(preset: RangePreset, latest: string): DateRange {
  const days = RANGE_PRESETS.find((p) => p.value === preset)?.days ?? 7;
  return { startDate: addDays(latest, -(days - 1)), endDate: latest };
}

export type RangeProblem = "missing" | "invalid" | "order" | "before-first" | "after-latest" | "too-long";

/**
 * Checks a custom range. Returns what is wrong with it, or `null` when the range is usable.
 * `first` is the archive's first date, `latest` its newest complete date.
 */
export function validateRange(range: DateRange, { first, latest }: { first: string; latest: string }): RangeProblem | null {
  const { startDate, endDate } = range;
  if (startDate === "" || endDate === "") return "missing";
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) return "invalid";
  if (startDate > endDate) return "order";
  if (startDate < first) return "before-first";
  if (endDate > latest) return "after-latest";
  if (daysInRange(startDate, endDate) > MAX_RANGE_DAYS) return "too-long";
  return null;
}

/** The message for a range problem: says what to do. Dates are already formatted for display. */
export function rangeProblemMessage(problem: RangeProblem, labels: { first: string; latest: string }): string {
  switch (problem) {
    case "missing":
      return "Enter a start date and an end date.";
    case "invalid":
      return "Enter real calendar dates.";
    case "order":
      return "Choose a start date on or before the end date.";
    case "before-first":
      return `Choose a start date on or after ${labels.first}. The archive starts there.`;
    case "after-latest":
      return `Choose an end date on or before ${labels.latest}. Newer days aren't in the archive yet.`;
    case "too-long":
      return `Choose a range of ${MAX_RANGE_DAYS} days or fewer.`;
  }
}
