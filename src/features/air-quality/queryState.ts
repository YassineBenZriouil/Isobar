import type { WeatherErrorKind } from "@/services/weather/models";

interface QueryLike {
  data: unknown;
  isRefetchError: boolean;
  fetchStatus: "fetching" | "paused" | "idle";
}

/** Why the shown data may be out of date, or `null` when it is current. */
export function staleReason(query: QueryLike): "offline" | "refresh-failed" | null {
  if (query.data === undefined) return null;
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  if (offline || query.fetchStatus === "paused") return "offline";
  if (query.isRefetchError) return "refresh-failed";
  return null;
}

/** What happened and what to do, per error kind. `subject` names the data ("air quality data"). */
export function errorCopy(kind: WeatherErrorKind, subject: string): { title: string; body: string } {
  switch (kind) {
    case "network":
      return { title: `Couldn't load ${subject}.`, body: "Check your connection and try again." };
    case "timeout":
      return { title: `Loading ${subject} took too long.`, body: "Try again in a moment." };
    case "rate-limit":
      return { title: `Too many requests for ${subject}.`, body: "Wait a minute, then try again." };
    case "not-found":
      return { title: `No ${subject} for this place.`, body: "Choose another place." };
    case "invalid-response":
      return { title: `Couldn't read the ${subject} that came back.`, body: "Try again later." };
    case "unavailable":
      return { title: `The ${subject} service isn't available right now.`, body: "Try again later." };
  }
}
