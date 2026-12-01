import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCATION, locationsStore } from "@/stores/locations";
import { toDeviceLocation } from "./geolocation";
import { locationStatus, resetGeolocationPermissionForTests, type LocationStatusInput } from "./locationStatus";
import { UseMyLocationButton } from "./UseMyLocationButton";

const base: LocationStatusInput = {
  supported: true,
  permission: "prompt",
  pending: false,
  inUse: false,
  lastError: null,
};

describe("locationStatus", () => {
  it("is 'ask' before the user has been asked", () => {
    expect(locationStatus(base)).toBe("ask");
  });
  it("is 'allowed' when permission is granted but another place is active", () => {
    expect(locationStatus({ ...base, permission: "granted" })).toBe("allowed");
  });
  it("is 'in-use' when the active place is the device location", () => {
    expect(locationStatus({ ...base, permission: "granted", inUse: true })).toBe("in-use");
  });
  it("is 'locating' while a request is in flight, even when in use", () => {
    expect(locationStatus({ ...base, pending: true, inUse: true })).toBe("locating");
  });
  it("is 'blocked' when the browser denies permission, even if the device place is still active", () => {
    expect(locationStatus({ ...base, permission: "denied", inUse: true })).toBe("blocked");
  });
  it("is 'blocked' after a denied request when the permission can't be read", () => {
    expect(locationStatus({ ...base, permission: "unknown", lastError: "permission-denied" })).toBe("blocked");
  });
  it("stops being 'blocked' once the user allows it again", () => {
    expect(locationStatus({ ...base, permission: "granted", lastError: "permission-denied" })).toBe("failed");
  });
  it("is 'failed' after a timeout or unavailable position", () => {
    expect(locationStatus({ ...base, lastError: "timeout" })).toBe("failed");
    expect(locationStatus({ ...base, lastError: "position-unavailable" })).toBe("failed");
  });
  it("is 'unsupported' without geolocation", () => {
    expect(locationStatus({ ...base, supported: false })).toBe("unsupported");
  });
});

/* ---- Button ------------------------------------------------------------------------- */

type PermissionState = "granted" | "prompt" | "denied";

function stubPermission(state: PermissionState) {
  const status = { state, addEventListener: vi.fn() };
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: { query: vi.fn(() => Promise.resolve(status)) },
  });
}

function stubGeolocation(result: { latitude: number; longitude: number } | { code: number }) {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: (success: PositionCallback, failure: PositionErrorCallback) => {
        if ("code" in result) {
          failure({ code: result.code, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        } else {
          success({
            coords: {
              ...result,
              accuracy: 10,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          });
        }
      },
    },
  });
}

describe("UseMyLocationButton status", () => {
  beforeEach(() => {
    resetGeolocationPermissionForTests();
    localStorage.clear();
    act(() => {
      locationsStore.update((state) => ({ ...state, active: DEFAULT_LOCATION }));
    });
  });
  afterEach(() => {
    resetGeolocationPermissionForTests();
  });

  it("offers 'Use my location' before it has been used", async () => {
    stubPermission("prompt");
    stubGeolocation({ latitude: 1, longitude: 2 });
    render(<UseMyLocationButton variant="icon" />);
    expect(await screen.findByRole("button", { name: "Use my location" })).toHaveAttribute("data-status", "ask");
  });

  it("shows 'Using your location', pressed, after locating", async () => {
    stubPermission("granted");
    stubGeolocation({ latitude: 51.5, longitude: -0.12 });
    const user = userEvent.setup();
    render(<UseMyLocationButton variant="icon" />);
    await user.click(await screen.findByRole("button", { name: "Use my location" }));
    const button = await screen.findByRole("button", { name: "Using your location" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Showing weather for your current location.")).toBeInTheDocument();
  });

  it("shows 'Location blocked' from the permission state and explains how to allow it without asking", async () => {
    stubPermission("denied");
    const getCurrentPosition = vi.fn();
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition } });
    const user = userEvent.setup();
    render(<UseMyLocationButton variant="icon" />);
    const button = await screen.findByRole("button", { name: "Location blocked" });
    await user.click(button);
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Location access is turned off for this site.");
  });

  it("is still marked in use when the device place is active on load", async () => {
    stubPermission("granted");
    stubGeolocation({ latitude: 1, longitude: 2 });
    act(() => {
      locationsStore.update((state) => ({ ...state, active: toDeviceLocation(40.71, -74.01) }));
    });
    render(<UseMyLocationButton variant="icon" />);
    expect(await screen.findByRole("button", { name: "Using your location" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows 'Try location again' after a timeout", async () => {
    stubPermission("prompt");
    stubGeolocation({ code: 3 });
    const user = userEvent.setup();
    render(<UseMyLocationButton variant="icon" />);
    await user.click(await screen.findByRole("button", { name: "Use my location" }));
    expect(await screen.findByRole("button", { name: "Try location again" })).toHaveAttribute("data-status", "failed");
  });
});
