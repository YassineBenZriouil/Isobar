import { useSyncExternalStore } from "react";
import type { GeolocationErrorKind } from "./geolocation";

/** The browser's answer for the geolocation permission; "unknown" when it can't be read. */
export type GeolocationPermission = "granted" | "prompt" | "denied" | "unknown";

/** What the location button shows. */
export type LocationStatus = "in-use" | "locating" | "allowed" | "ask" | "blocked" | "failed" | "unsupported";

export interface LocationStatusInput {
  supported: boolean;
  permission: GeolocationPermission;
  pending: boolean;
  /** The active place is the device location. */
  inUse: boolean;
  lastError: GeolocationErrorKind | null;
}

/**
 * One status from everything we know, most specific first: a request in flight, then
 * "can't" (unsupported, blocked), then "in use", then the last failure, then idle.
 */
export function locationStatus({ supported, permission, pending, inUse, lastError }: LocationStatusInput): LocationStatus {
  if (!supported || lastError === "unsupported") return "unsupported";
  if (pending) return "locating";
  if (permission === "denied" || (lastError === "permission-denied" && permission !== "granted")) return "blocked";
  if (inUse) return "in-use";
  if (lastError !== null) return "failed";
  return permission === "granted" ? "allowed" : "ask";
}

/** Button label (desktop text, tooltip and accessible name) and a one-line status for screen readers. */
export const LOCATION_STATUS_COPY: Record<LocationStatus, { label: string; announce: string }> = {
  "in-use": { label: "Using your location", announce: "Showing weather for your current location." },
  locating: { label: "Locating…", announce: "Finding your location." },
  allowed: { label: "Use my location", announce: "" },
  ask: { label: "Use my location", announce: "" },
  blocked: { label: "Location blocked", announce: "Location access is blocked for this site." },
  failed: { label: "Try location again", announce: "Your location couldn't be found." },
  unsupported: { label: "Location unavailable", announce: "This browser can't share your location." },
};

/* ---- Live permission state (Permissions API) ------------------------------------------ */

let permission: GeolocationPermission = "unknown";
let watching = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function toPermission(state: string): GeolocationPermission {
  return state === "granted" || state === "prompt" || state === "denied" ? state : "unknown";
}

function startWatching() {
  if (watching) return;
  watching = true;
  if (typeof navigator === "undefined" || !("permissions" in navigator)) return;
  navigator.permissions
    .query({ name: "geolocation" })
    .then((status) => {
      permission = toPermission(status.state);
      emit();
      // Fires when the user changes the site setting, so "Blocked" clears without a reload.
      status.addEventListener("change", () => {
        permission = toPermission(status.state);
        emit();
      });
    })
    .catch(() => {
      // Some browsers refuse to query geolocation; the button still works, it just can't
      // show "allowed" or "blocked" until the user presses it.
    });
}

function subscribe(listener: () => void) {
  startWatching();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current geolocation permission, kept live. Never prompts. */
export function useGeolocationPermission(): GeolocationPermission {
  return useSyncExternalStore(
    subscribe,
    () => permission,
    () => "unknown",
  );
}

/** Tests only: reset the module state. */
export function resetGeolocationPermissionForTests() {
  permission = "unknown";
  watching = false;
  listeners.clear();
}
