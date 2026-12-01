/** Open-Meteo is requested with `timeformat=unixtime`: instants arrive as epoch seconds. */
export function secondsToMs(seconds: number): number {
  return seconds * 1000;
}

export function nullableSecondsToMs(seconds: number | null): number | null {
  return seconds === null ? null : seconds * 1000;
}

/**
 * Local calendar date ("YYYY-MM-DD") of a daily entry. Open-Meteo builds daily boundaries
 * with the fixed `utc_offset_seconds` of the request time (its docs: DST changes inside the
 * range are ignored), so shifting by that same offset recovers exactly the API's own date.
 */
export function localDateFromEpoch(epochSeconds: number, utcOffsetSeconds: number): string {
  return new Date((epochSeconds + utcOffsetSeconds) * 1000).toISOString().slice(0, 10);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/** Today's calendar date in an IANA zone (UTC when the zone is unknown). */
export function todayIn(timezone: string | null, now: number = Date.now()): string {
  try {
    // en-CA formats as YYYY-MM-DD.
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone ?? "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

export function addDays(isoDate: string, days: number): string {
  const time = Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000;
  return new Date(time).toISOString().slice(0, 10);
}

/**
 * "+HH:MM" for a UTC offset in seconds. Intl.DateTimeFormat accepts offset strings as
 * `timeZone` (ECMA-402, 2024), so this is a usable zone when only an offset is known.
 */
export function offsetTimezone(offsetSeconds: number): string {
  const sign = offsetSeconds < 0 ? "-" : "+";
  const total = Math.abs(Math.round(offsetSeconds / 60));
  const hours = String(Math.floor(total / 60)).padStart(2, "0");
  const minutes = String(total % 60).padStart(2, "0");
  return `${sign}${hours}:${minutes}`;
}
