import type { GeoLocation } from "@/services/weather/models";
import { coordinateId, roundTo2 } from "./placeLabel";

export type GeolocationErrorKind = "unsupported" | "permission-denied" | "position-unavailable" | "timeout";

/** What happened, then what to do. Plain copy, no blame. */
export const GEOLOCATION_MESSAGES: Record<GeolocationErrorKind, { title: string; body: string }> = {
  unsupported: {
    title: "This browser can't share your location.",
    body: "Search for a place by name instead.",
  },
  "permission-denied": {
    title: "Location access is turned off for this site.",
    body: "To allow it, open the site settings from the icon next to the address bar, set Location to Allow, then try again. Or search for a place by name.",
  },
  "position-unavailable": {
    title: "Your device couldn't work out where you are.",
    body: "Check that location services are on in your device settings and try again, or search for a place by name.",
  },
  timeout: {
    title: "Finding your location took too long.",
    body: "Try again, ideally with a clearer view of the sky or a network connection, or search for a place by name.",
  },
};

export class GeolocationFailure extends Error {
  readonly kind: GeolocationErrorKind;
  constructor(kind: GeolocationErrorKind) {
    super(GEOLOCATION_MESSAGES[kind].title);
    this.name = "GeolocationFailure";
    this.kind = kind;
  }
}

/** Maps a GeolocationPositionError (or anything thrown) to one of four kinds. */
export function geolocationErrorKind(error: unknown): GeolocationErrorKind {
  if (error instanceof GeolocationFailure) return error.kind;
  if (typeof error === "object" && error !== null && "code" in error) {
    switch (error.code) {
      case 1:
        return "permission-denied";
      case 2:
        return "position-unavailable";
      case 3:
        return "timeout";
    }
  }
  return "position-unavailable";
}

/**
 * A device position as a GeoLocation. Open-Meteo has no reverse geocoding, so the place is
 * named "Current location"; coordinates are rounded to 2 decimals (about 1 km).
 */
export function toDeviceLocation(latitude: number, longitude: number): GeoLocation {
  const lat = roundTo2(latitude);
  const lon = roundTo2(longitude);
  return {
    id: coordinateId(lat, lon),
    name: "Current location",
    admin1: null,
    country: null,
    countryCode: null,
    latitude: lat,
    longitude: lon,
    timezone: null,
    source: "device",
  };
}

export const GEOLOCATION_TIMEOUT_MS = 15_000;

/** Asks the browser for one position. Only call this from a user action. */
export function requestDeviceLocation(
  geolocation: Geolocation | undefined = typeof navigator === "undefined" ? undefined : navigator.geolocation,
): Promise<GeoLocation> {
  return new Promise((resolve, reject) => {
    if (geolocation === undefined || typeof geolocation.getCurrentPosition !== "function") {
      reject(new GeolocationFailure("unsupported"));
      return;
    }
    geolocation.getCurrentPosition(
      (position) => {
        resolve(toDeviceLocation(position.coords.latitude, position.coords.longitude));
      },
      (error) => {
        reject(new GeolocationFailure(geolocationErrorKind(error)));
      },
      { enableHighAccuracy: false, timeout: GEOLOCATION_TIMEOUT_MS, maximumAge: 5 * 60_000 },
    );
  });
}
