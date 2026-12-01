/**
 * Shared copy for failed and stale queries, per the YBZ voice: say what happened, then
 * what to do; never blame the user; no exclamation marks.
 */
import { WeatherServiceError, type WeatherErrorKind } from "@/services/weather/models";

export interface QueryCopy {
  title: string;
  body: string;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const COPY: Record<WeatherErrorKind, (subject: string) => QueryCopy> = {
  network: (subject) => ({
    title: `Couldn't reach the weather service to load ${subject}.`,
    body: "Check your connection and try again.",
  }),
  timeout: (subject) => ({
    title: `The weather service took too long to send ${subject}.`,
    body: "Try again in a moment.",
  }),
  "rate-limit": (subject) => ({
    title: `The weather service is limiting requests, so ${subject} couldn't load.`,
    body: "Wait a minute, then try again.",
  }),
  unavailable: (subject) => ({
    title: `The weather service isn't available right now, so ${subject} couldn't load.`,
    body: "Try again in a few minutes.",
  }),
  "not-found": (subject) => ({
    title: `${capitalise(subject)} isn't available for this place.`,
    body: "Choose another place and try again.",
  }),
  "invalid-response": (subject) => ({
    title: `The weather service sent ${subject} in a form the app couldn't read.`,
    body: "Try again later. If it keeps happening, choose another place.",
  }),
};

/** What happened + what to do, for a failed query with no data to show. */
export function describeQueryError(error: unknown, subject: string, online: boolean): QueryCopy {
  if (!online) {
    return {
      title: `You're offline, and there's no saved copy of ${subject}.`,
      body: "Connect to the internet and try again.",
    };
  }
  if (error instanceof WeatherServiceError) return COPY[error.kind](subject);
  return { title: `Couldn't load ${subject}.`, body: "Try again in a few minutes." };
}

/** Reason shown in StaleNotice when cached data is on screen, or null when the data is fresh. */
export function staleReason(input: {
  online: boolean;
  isError: boolean;
  hasData: boolean;
}): "offline" | "refresh-failed" | null {
  if (!input.hasData) return null;
  if (!input.online) return "offline";
  if (input.isError) return "refresh-failed";
  return null;
}
