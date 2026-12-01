/**
 * Pure helpers shared by the Today page, the forecasts and the insights. No React here,
 * so everything is unit-testable with plain data.
 */
import type { CurrentConditions, DailyPoint, HourlyPoint } from "@/services/weather/models";

/* ---- UV index (WHO Global Solar UV Index) ----------------------------------------- */

export type UvCategory = "Low" | "Moderate" | "High" | "Very high" | "Extreme";

/** WHO categories: 0–2 low, 3–5 moderate, 6–7 high, 8–10 very high, 11+ extreme. */
export function uvCategory(index: number | null): UvCategory | null {
  if (index === null || !Number.isFinite(index) || index < 0) return null;
  // The WHO bands are whole numbers; a forecast of 5.6 is reported as UV 6.
  const rounded = Math.round(index);
  if (rounded <= 2) return "Low";
  if (rounded <= 5) return "Moderate";
  if (rounded <= 7) return "High";
  if (rounded <= 10) return "Very high";
  return "Extreme";
}

/** WHO: from UV 6 ("high") protection is essential. */
export const UV_ELEVATED_THRESHOLD = 6;

/* ---- Local calendar dates ----------------------------------------------------------- */

const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();

/** "YYYY-MM-DD" of an instant in the given IANA zone (or offset zone like "+02:00"). */
export function localDateKey(epochMs: number, timezone: string): string {
  let formatter = dateKeyFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dateKeyFormatters.set(timezone, formatter);
  }
  const parts = formatter.formatToParts(epochMs);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/* ---- Numbers -------------------------------------------------------------------------- */

export function finite(values: ReadonlyArray<number | null>): number[] {
  return values.filter((value): value is number => value !== null && Number.isFinite(value));
}

export function minOf(values: ReadonlyArray<number | null>): number | null {
  const list = finite(values);
  return list.length === 0 ? null : Math.min(...list);
}

export function maxOf(values: ReadonlyArray<number | null>): number | null {
  const list = finite(values);
  return list.length === 0 ? null : Math.max(...list);
}

/* ---- Hourly range and sun events ------------------------------------------------------- */

export type HourlyRange = 12 | 24 | 48;

export function hoursInRange(hourly: readonly HourlyPoint[], range: HourlyRange): HourlyPoint[] {
  return hourly.slice(0, range);
}

export interface SunEvent {
  kind: "sunrise" | "sunset";
  time: number;
}

/** Sunrises and sunsets that fall inside [start, end], oldest first. */
export function sunEventsBetween(daily: readonly DailyPoint[], start: number, end: number): SunEvent[] {
  const events: SunEvent[] = [];
  for (const day of daily) {
    if (day.sunrise !== null && day.sunrise >= start && day.sunrise <= end) {
      events.push({ kind: "sunrise", time: day.sunrise });
    }
    if (day.sunset !== null && day.sunset >= start && day.sunset <= end) {
      events.push({ kind: "sunset", time: day.sunset });
    }
  }
  return events.sort((a, b) => a.time - b.time);
}

/** Index of the hourly point whose hour contains `time` (the last point at or before it). */
export function hourIndexFor(hourly: readonly HourlyPoint[], time: number): number {
  let found = -1;
  hourly.forEach((point, index) => {
    if (point.time <= time) found = index;
  });
  return found;
}

/* ---- Current conditions in the hourly series ---------------------------------------- */

const HOUR_MS = 3_600_000;

/**
 * The hourly series with the hour under way (the one containing `current.time`) carrying the
 * current observation's temperature, feels-like, wind and condition, so "Now" in the hour list,
 * the chart and the insights agrees with the headline. The chance and amount of precipitation
 * stay the hour's: current conditions have no chance. A missing current value keeps the hour's.
 */
export function withCurrentHour(
  hourly: readonly HourlyPoint[],
  current: CurrentConditions | null | undefined,
): HourlyPoint[] {
  if (!current) return [...hourly];
  return hourly.map((point) =>
    current.time >= point.time && current.time < point.time + HOUR_MS
      ? {
          ...point,
          temperature: current.temperature ?? point.temperature,
          apparentTemperature: current.apparentTemperature ?? point.apparentTemperature,
          windSpeed: current.windSpeed ?? point.windSpeed,
          windGusts: current.windGusts ?? point.windGusts,
          windDirection: current.windDirection ?? point.windDirection,
          condition: current.condition,
        }
      : point,
  );
}

/* ---- Daily range bar -------------------------------------------------------------------- */

export interface RangeBar {
  /** Percent from the left of the track where the day's low sits. */
  start: number;
  /** Percent width of the day's low–high span. */
  width: number;
}

/**
 * Position of one day's low–high span on the period's overall min–max scale. `null` when the
 * day or the period lacks data. A zero-width span (low == high) still gets a visible sliver.
 */
export function rangeBar(
  low: number | null,
  high: number | null,
  periodMin: number | null,
  periodMax: number | null,
): RangeBar | null {
  if (low === null || high === null || periodMin === null || periodMax === null) return null;
  const span = periodMax - periodMin;
  if (span <= 0) return { start: 0, width: 100 };
  const clamp = (value: number) => Math.min(100, Math.max(0, value));
  const start = clamp(((Math.min(low, high) - periodMin) / span) * 100);
  const end = clamp(((Math.max(low, high) - periodMin) / span) * 100);
  return { start, width: Math.max(end - start, 2) };
}

/** Overall min of the lows and max of the highs across a period. */
export function periodExtent(daily: readonly DailyPoint[]): { min: number | null; max: number | null } {
  return {
    min: minOf(daily.map((day) => day.temperatureMin)),
    max: maxOf(daily.map((day) => day.temperatureMax)),
  };
}
