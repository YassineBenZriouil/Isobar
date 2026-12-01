import { formatDate } from "@/lib/format";

/** "24 Nov 2026" for a local "YYYY-MM-DD" date. The string is already local, so it is read in UTC. */
export function formatIsoDate(isoDate: string): string {
  return formatDate(Date.parse(`${isoDate}T00:00:00Z`), "UTC");
}

const shortFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * "24 Nov" at the location, for chart axes. `@/lib/format` has no day-and-month format without
 * a weekday or year, so this one lives here.
 */
export function formatShortDate(epochMs: number, timezone: string): string {
  let format = shortFormats.get(timezone);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(typeof navigator === "undefined" ? undefined : navigator.language, {
      day: "numeric",
      month: "short",
      timeZone: timezone,
    });
    shortFormats.set(timezone, format);
  }
  return format.format(epochMs);
}
