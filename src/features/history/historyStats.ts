import type { ConditionFamily, DailyPoint, HistoricalDay } from "@/services/weather/models";
import { sameDateLastYear } from "./historyRange";

export interface DayValue {
  date: string;
  /** Local midnight, epoch ms. */
  time: number;
  value: number;
}

export interface ConditionCount {
  family: ConditionFamily;
  count: number;
}

export interface HistorySummary {
  dayCount: number;
  meanHigh: number | null;
  meanLow: number | null;
  /** Highest daily maximum. */
  warmestDay: DayValue | null;
  /** Lowest daily minimum. */
  coldestNight: DayValue | null;
  /** Sum over the days that have a value; `null` when no day has one. */
  totalPrecipitation: number | null;
  /** Days without a precipitation value (excluded from the total). */
  missingPrecipitationDays: number;
  /** Day with the most precipitation; `null` when every known day was dry. */
  wettestDay: DayValue | null;
  /** Highest daily maximum wind speed. */
  windiestDay: DayValue | null;
  /** Highest daily maximum gust. */
  strongestGust: DayValue | null;
  /** Days per condition family, most frequent first; ties keep `FAMILY_ORDER`. */
  conditionCounts: ConditionCount[];
}

export const FAMILY_LABELS: Record<ConditionFamily, string> = {
  clear: "Clear",
  "partly-cloudy": "Partly cloudy",
  cloudy: "Cloudy",
  fog: "Fog",
  drizzle: "Drizzle",
  rain: "Rain",
  "freezing-rain": "Freezing rain",
  snow: "Snow",
  showers: "Showers",
  "snow-showers": "Snow showers",
  thunderstorm: "Thunderstorm",
  unknown: "Unknown",
};

const FAMILY_ORDER = Object.keys(FAMILY_LABELS);

function known(value: number | null): value is number {
  return value !== null && Number.isFinite(value);
}

export function mean(values: readonly (number | null)[]): number | null {
  const present = values.filter(known);
  if (present.length === 0) return null;
  return present.reduce((sum, v) => sum + v, 0) / present.length;
}

/** The day with the largest (or smallest) value; the earliest day wins a tie. */
function extreme(
  days: readonly HistoricalDay[],
  pick: (day: HistoricalDay) => number | null,
  direction: "max" | "min",
): DayValue | null {
  let best: DayValue | null = null;
  for (const day of days) {
    const value = pick(day);
    if (!known(value)) continue;
    if (best === null || (direction === "max" ? value > best.value : value < best.value)) {
      best = { date: day.date, time: day.time, value };
    }
  }
  return best;
}

export function summariseHistory(days: readonly HistoricalDay[]): HistorySummary {
  const precipitation = days.map((d) => d.precipitationSum);
  const knownPrecipitation = precipitation.filter(known);
  const wettest = extreme(days, (d) => d.precipitationSum, "max");

  const counts = new Map<ConditionFamily, number>();
  for (const day of days) counts.set(day.condition.family, (counts.get(day.condition.family) ?? 0) + 1);
  const conditionCounts = [...counts.entries()]
    .map(([family, count]) => ({ family, count }))
    .sort((a, b) => b.count - a.count || FAMILY_ORDER.indexOf(a.family) - FAMILY_ORDER.indexOf(b.family));

  return {
    dayCount: days.length,
    meanHigh: mean(days.map((d) => d.temperatureMax)),
    meanLow: mean(days.map((d) => d.temperatureMin)),
    warmestDay: extreme(days, (d) => d.temperatureMax, "max"),
    coldestNight: extreme(days, (d) => d.temperatureMin, "min"),
    totalPrecipitation: knownPrecipitation.length === 0 ? null : knownPrecipitation.reduce((s, v) => s + v, 0),
    missingPrecipitationDays: precipitation.length - knownPrecipitation.length,
    wettestDay: wettest !== null && wettest.value > 0 ? wettest : null,
    windiestDay: extreme(days, (d) => d.windSpeedMax, "max"),
    strongestGust: extreme(days, (d) => d.windGustsMax, "max"),
    conditionCounts,
  };
}

/* ---- Forecast vs the same dates last year -------------------------------------------- */

export interface ComparisonRow {
  /** Forecast date (local). */
  date: string;
  time: number;
  /** The date last year the observed values are from. */
  observedDate: string;
  forecastMax: number | null;
  forecastMin: number | null;
  observedMax: number | null;
  observedMin: number | null;
}

/** Pairs each forecast day with the observed day on the same date one year earlier. */
export function buildComparison(
  forecast: readonly DailyPoint[],
  observed: readonly HistoricalDay[],
): ComparisonRow[] {
  const byDate = new Map(observed.map((day) => [day.date, day]));
  return forecast.map((day) => {
    const observedDate = sameDateLastYear(day.date);
    const match = byDate.get(observedDate);
    return {
      date: day.date,
      time: day.time,
      observedDate,
      forecastMax: day.temperatureMax,
      forecastMin: day.temperatureMin,
      observedMax: match?.temperatureMax ?? null,
      observedMin: match?.temperatureMin ?? null,
    };
  });
}
