/**
 * Display strings for weather values. Every function takes a canonical value (see
 * `services/weather/models`) and returns a string in the user's units and locale.
 *
 * Missing data (`null`) renders as an em dash. Screen readers should hear "not available"
 * instead: render with `accessibleText()` (DataRow does this for you).
 *
 * Times are always formatted in the location's IANA time zone, never the browser's.
 */
import type { Preferences } from "@/stores/preferences";
import {
  convertDistance,
  convertPrecipitation,
  convertPressure,
  convertTemperature,
  convertWind,
  UNIT_SYMBOLS,
} from "./units";

export const NOT_AVAILABLE = "—";
export const NOT_AVAILABLE_TEXT = "not available";

/** The text a screen reader should get for a formatted value. */
export function accessibleText(display: string): string {
  return display === NOT_AVAILABLE ? NOT_AVAILABLE_TEXT : display;
}

function currentLocale(): string | undefined {
  return typeof navigator === "undefined" ? undefined : navigator.language;
}

const numberFormatCache = new Map<string, Intl.NumberFormat>();

function number(value: number, options: Intl.NumberFormatOptions = {}): string {
  const locale = currentLocale();
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let formatter = numberFormatCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormatCache.set(key, formatter);
  }
  // `+ 0` turns -0 into 0 so a rounded "-0" never shows.
  return formatter.format(value + 0);
}

function roundTo(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

export function formatNumber(value: number | null, maximumFractionDigits = 0): string {
  if (value === null || !Number.isFinite(value)) return NOT_AVAILABLE;
  return number(roundTo(value, maximumFractionDigits), { maximumFractionDigits });
}

export function formatTemperature(
  celsius: number | null,
  prefs: Pick<Preferences, "temperatureUnit">,
  { withUnit = true }: { withUnit?: boolean } = {},
): string {
  const value = convertTemperature(celsius, prefs.temperatureUnit);
  if (value === null) return NOT_AVAILABLE;
  const digits = number(Math.round(value), { maximumFractionDigits: 0 });
  return withUnit ? `${digits}${UNIT_SYMBOLS[prefs.temperatureUnit]}` : `${digits}°`;
}

export function formatWind(kmh: number | null, prefs: Pick<Preferences, "windUnit">): string {
  const value = convertWind(kmh, prefs.windUnit);
  if (value === null) return NOT_AVAILABLE;
  const digits = prefs.windUnit === "ms" && value < 10 ? 1 : 0;
  return `${formatNumber(value, digits)} ${UNIT_SYMBOLS[prefs.windUnit]}`;
}

export function formatPrecipitation(
  mm: number | null,
  prefs: Pick<Preferences, "precipitationUnit">,
): string {
  const value = convertPrecipitation(mm, prefs.precipitationUnit);
  if (value === null) return NOT_AVAILABLE;
  const digits = prefs.precipitationUnit === "inch" ? 2 : 1;
  return `${formatNumber(value, digits)} ${UNIT_SYMBOLS[prefs.precipitationUnit]}`;
}

export function formatPressure(hpa: number | null, prefs: Pick<Preferences, "pressureUnit">): string {
  const value = convertPressure(hpa, prefs.pressureUnit);
  if (value === null) return NOT_AVAILABLE;
  const digits = prefs.pressureUnit === "inhg" ? 2 : 0;
  const text = number(roundTo(value, digits), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  });
  return `${text} ${UNIT_SYMBOLS[prefs.pressureUnit]}`;
}

/** Visibility and other distances, given in metres. */
export function formatDistance(metres: number | null, prefs: Pick<Preferences, "distanceUnit">): string {
  const value = convertDistance(metres, prefs.distanceUnit);
  if (value === null) return NOT_AVAILABLE;
  const digits = value < 10 ? 1 : 0;
  return `${formatNumber(value, digits)} ${UNIT_SYMBOLS[prefs.distanceUnit]}`;
}

/** `value` is 0–100. */
export function formatPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return NOT_AVAILABLE;
  return number(Math.round(value) / 100, { style: "percent", maximumFractionDigits: 0 });
}

const COMPASS_POINTS = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
] as const;

const COMPASS_NAMES: Record<(typeof COMPASS_POINTS)[number], string> = {
  N: "north",
  NNE: "north-northeast",
  NE: "northeast",
  ENE: "east-northeast",
  E: "east",
  ESE: "east-southeast",
  SE: "southeast",
  SSE: "south-southeast",
  S: "south",
  SSW: "south-southwest",
  SW: "southwest",
  WSW: "west-southwest",
  W: "west",
  WNW: "west-northwest",
  NW: "northwest",
  NNW: "north-northwest",
};

function compassPoint(degrees: number): (typeof COMPASS_POINTS)[number] {
  const normalised = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalised / 22.5) % 16;
  return COMPASS_POINTS[index] ?? "N";
}

/** 16-point compass abbreviation, e.g. "NW". */
export function formatCompassDirection(degrees: number | null): string {
  if (degrees === null || !Number.isFinite(degrees)) return NOT_AVAILABLE;
  return compassPoint(degrees);
}

/** Spelled-out compass direction for screen readers, e.g. "northwest". */
export function formatCompassName(degrees: number | null): string {
  if (degrees === null || !Number.isFinite(degrees)) return NOT_AVAILABLE_TEXT;
  return COMPASS_NAMES[compassPoint(degrees)];
}

/* ---- Time -------------------------------------------------------------------------- */

const dateFormatCache = new Map<string, Intl.DateTimeFormat>();

function dateFormat(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const locale = currentLocale();
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let formatter = dateFormatCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateFormatCache.set(key, formatter);
  }
  return formatter;
}

/** Falls back to UTC (never the browser zone) when a location has no known zone. */
function zone(timezone: string | null | undefined): string {
  return timezone ?? "UTC";
}

/** "12h" or "24h": the preference, or for "auto" the hour cycle of the user's locale. */
function hourCycle(timeFormat: Preferences["timeFormat"]): "12h" | "24h" {
  if (timeFormat !== "auto") return timeFormat;
  const cycle = dateFormat({ hour: "numeric" }).resolvedOptions().hourCycle;
  return cycle === "h11" || cycle === "h12" ? "12h" : "24h";
}

/**
 * 12-hour clocks use a numeric hour ("6:33 AM"); 24-hour clocks pad it ("06:33", "00:00")
 * with an explicit h23 cycle so midnight never reads "24".
 */
function hourOptions(timeFormat: Preferences["timeFormat"]): Intl.DateTimeFormatOptions {
  return hourCycle(timeFormat) === "12h"
    ? { hour: "numeric", hour12: true }
    : { hour: "2-digit", hourCycle: "h23" };
}

/** Clock time at the location, e.g. "14:05", "06:33" or "2:05 PM". */
export function formatTime(
  epochMs: number | null,
  timezone: string | null | undefined,
  prefs: Pick<Preferences, "timeFormat">,
): string {
  if (epochMs === null || !Number.isFinite(epochMs)) return NOT_AVAILABLE;
  return dateFormat({ minute: "2-digit", timeZone: zone(timezone), ...hourOptions(prefs.timeFormat) }).format(
    epochMs,
  );
}

/** Hour only, for chart axes: "06", "18" on a 24-hour clock, "6 AM" on a 12-hour one. */
export function formatHour(
  epochMs: number | null,
  timezone: string | null | undefined,
  prefs: Pick<Preferences, "timeFormat">,
): string {
  if (epochMs === null || !Number.isFinite(epochMs)) return NOT_AVAILABLE;
  return dateFormat({ timeZone: zone(timezone), ...hourOptions(prefs.timeFormat) }).format(epochMs);
}

/** Weekday at the location, e.g. "Mon"; `long` gives "Monday"; `withDate` adds "1 Dec". */
export function formatDay(
  epochMs: number | null,
  timezone: string | null | undefined,
  { weekday = "short", withDate = false }: { weekday?: "short" | "long"; withDate?: boolean } = {},
): string {
  if (epochMs === null || !Number.isFinite(epochMs)) return NOT_AVAILABLE;
  return dateFormat({
    weekday,
    ...(withDate ? { day: "numeric", month: "short" } : {}),
    timeZone: zone(timezone),
  }).format(epochMs);
}

/** Calendar date at the location, e.g. "1 Dec 2026". */
export function formatDate(epochMs: number | null, timezone: string | null | undefined): string {
  if (epochMs === null || !Number.isFinite(epochMs)) return NOT_AVAILABLE;
  return dateFormat({ day: "numeric", month: "short", year: "numeric", timeZone: zone(timezone) }).format(
    epochMs,
  );
}

/** Day and month at the location, in the locale's order, e.g. "24 Nov" or "Nov 24". */
export function formatShortDate(epochMs: number, timezone: string | null): string {
  if (!Number.isFinite(epochMs)) return NOT_AVAILABLE;
  return dateFormat({ day: "numeric", month: "short", timeZone: zone(timezone) }).format(epochMs);
}

/** Latitude and longitude with hemisphere letters, e.g. "51.51° N, 0.13° W". */
export function formatCoordinates(latitude: number, longitude: number): string {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return NOT_AVAILABLE;
  const part = (value: number, positive: string, negative: string) => {
    const rounded = roundTo(value, 2);
    const digits = number(Math.abs(rounded), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${digits}° ${rounded < 0 ? negative : positive}`;
  };
  return `${part(latitude, "N", "S")}, ${part(longitude, "E", "W")}`;
}

/** A length of time, e.g. "10 h 32 min", "45 min". */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return NOT_AVAILABLE;
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${number(minutes)} min`;
  if (minutes === 0) return `${number(hours)} h`;
  return `${number(hours)} h ${number(minutes)} min`;
}
