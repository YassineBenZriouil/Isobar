import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { usePreferences } from "@/stores/preferences";

export interface StaleNoticeProps {
  /** When the shown data was fetched (`Provenance.fetchedAt`). */
  fetchedAt: number;
  /** The location's IANA zone; times are never shown in the browser's zone. */
  timezone: string | null;
  /** Why fresh data is missing. */
  reason: "offline" | "refresh-failed";
  className?: string;
}

const REASON_TEXT: Record<StaleNoticeProps["reason"], string> = {
  offline: "offline",
  "refresh-failed": "couldn't refresh",
};

/** "Showing data from 14:05 — offline": shown beside cached data that could not refresh. */
export function StaleNotice({ fetchedAt, timezone, reason, className }: StaleNoticeProps) {
  const { preferences } = usePreferences();
  return (
    <p role="status" className={cn("text-caption text-text-muted tabular-nums", className)}>
      Showing data from {formatTime(fetchedAt, timezone, preferences)} — {REASON_TEXT[reason]}
    </p>
  );
}
