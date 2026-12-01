export const RADAR_FRAME_MS = 700;
export const RADAR_OPACITY = 0.7;

/** Source and layer id for one radar frame. */
export function radarLayerId(time: number): string {
  return `wx-radar-${time}`;
}

/** The frame shown: the chosen one, or the latest when none is chosen. Clamped to the list. */
export function displayedFrame(chosen: number | null, count: number): number {
  if (count === 0) return -1;
  if (chosen === null) return count - 1;
  return Math.max(0, Math.min(count - 1, chosen));
}

/** Next frame while playing; wraps from the latest back to the oldest. */
export function nextFrame(current: number, count: number): number {
  if (count <= 0) return -1;
  return (current + 1) % count;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/** "20 min ago", "Just now" */
export function minutesAgo(time: number, now: number): string {
  const minutes = Math.round((now - time) / 60_000);
  if (minutes <= 1) return "Just now";
  return `${minutes} min ago`;
}

/** The viewer's own time zone, for radar times when the active place has none. */
export function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

export function supportsWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
