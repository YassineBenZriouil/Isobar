import { useEffect, useState } from "react";
import { formatCoordinates, formatTime } from "@/lib/format";
import type { GeoLocation } from "@/services/weather/models";
import { usePreferences } from "@/stores";

/** "Region, Country", or the coordinates when the place has neither (a picked map point). */
export function placeMeta(location: GeoLocation): string {
  const parts = [location.admin1, location.country].filter(
    (part, index, all): part is string => part !== null && part !== "" && all.indexOf(part) === index,
  );
  return parts.length === 0 ? formatCoordinates(location.latitude, location.longitude) : parts.join(", ");
}

function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 60_000);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  return now;
}

/**
 * The page meta line in Today's canonical form:
 * "<region, country | coordinates> · <local time> local time · Updated <fetch time>".
 * `fetchedAt` is `null` until data has arrived, and the "Updated" part is left out.
 */
export function usePageMeta(location: GeoLocation, timezone: string | null, fetchedAt: number | null): string {
  const { preferences } = usePreferences();
  const now = useMinuteClock();
  const zone = timezone ?? location.timezone ?? "UTC";
  return [
    placeMeta(location),
    `${formatTime(now, zone, preferences)} local time`,
    fetchedAt === null ? null : `Updated ${formatTime(fetchedAt, zone, preferences)}`,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}
