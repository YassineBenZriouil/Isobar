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

function hourOptions(timeFormat: Preferences["timeFormat"]): Intl.DateTimeFormatOptions {
  if (timeFormat === "12h") return { hour12: true };
  if (timeFormat === "24h") return { hourCycle: "h23" };
  return {};
}

/** Clock time at the location, e.g. "14:05" or "2:05 PM". */
export function formatTime(
  epochMs: number | null,
  timezone: string | null | undefined,
  prefs: Pick<Preferences, "timeFormat">,
): string {
  if (epochMs === null || !Number.isFinite(epochMs)) return NOT_AVAILABLE;
  return dateFormat({
    hour: "numeric",
    minute: "2-digit",
    timeZone: zone(timezone),
    ...hourOptions(prefs.timeFormat),
  }).format(epochMs);
}

/** Hour only, for chart axes, e.g. "14" or "2 PM". */
export function formatHour(
  epochMs: number | null,
  timezone: string | null | undefined,
  prefs: Pick<Preferences, "timeFormat">,
): string {
  if (epochMs === null || !Number.isFinite(epochMs)) return NOT_AVAILABLE;
  return dateFormat({ hour: "numeric", timeZone: zone(timezone), ...hourOptions(prefs.timeFormat) }).format(
    epochMs,
  );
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
