import type { WeatherErrorKind } from "@/services/weather/models";

export interface ErrorCopy {
  title: string;
  body: string;
}

/** What happened, then what to do. Never blames the user. */
const COPY: Record<WeatherErrorKind, ErrorCopy> = {
  network: {
    title: "Couldn't reach the weather service.",
    body: "Check your connection and try again.",
  },
  timeout: {
    title: "The weather service took too long to answer.",
    body: "Try again in a moment.",
  },
  "rate-limit": {
    title: "The weather service is limiting requests from this connection.",
    body: "Wait a minute, then try again.",
  },
  unavailable: {
    title: "The weather service isn't available right now.",
    body: "Try again in a few minutes.",
  },
  "not-found": {
    title: "There's no forecast for this place.",
    body: "Choose another place in Places and try again.",
  },
  "invalid-response": {
    title: "The weather service sent data the app couldn't read.",
    body: "Try again later. If it keeps happening, choose another place.",
  },
};

const OFFLINE: ErrorCopy = {
  title: "You're offline, and there's no saved forecast for this place.",
  body: "Connect to the internet and try again.",
};

/** Copy for a failed forecast request. `kind` is null for an error that is not a WeatherServiceError. */
export function forecastErrorCopy(kind: WeatherErrorKind | null, online: boolean): ErrorCopy {
  if (!online) return OFFLINE;
  return kind === null ? COPY.unavailable : COPY[kind];
}
