import { formatDate } from "@/lib/format";

/** "24 Nov 2026" for a local "YYYY-MM-DD" date. The string is already local, so it is read in UTC. */
export function formatIsoDate(isoDate: string): string {
  return formatDate(Date.parse(`${isoDate}T00:00:00Z`), "UTC");
}
