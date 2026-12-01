import {
  GEOLOCATION_MESSAGES,
  GeolocationFailure,
  geolocationErrorKind,
  requestDeviceLocation,
  toDeviceLocation,
} from "./geolocation";

function fakeGeolocation(
  behaviour: { coords: { latitude: number; longitude: number } } | { code: number },
): Geolocation {
  return {
    getCurrentPosition: (success, failure) => {
      if ("coords" in behaviour) {
        const { latitude, longitude } = behaviour.coords;
        success({
          coords: {
            latitude,
            longitude,
            accuracy: 10,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: 0,
          toJSON: () => ({}),
        });
      } else {
        failure?.({ code: behaviour.code, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      }
    },
    watchPosition: () => 0,
    clearWatch: () => undefined,
  };
}

describe("geolocation", () => {
  it("maps browser error codes to kinds", () => {
    expect(geolocationErrorKind({ code: 1 })).toBe("permission-denied");
    expect(geolocationErrorKind({ code: 2 })).toBe("position-unavailable");
    expect(geolocationErrorKind({ code: 3 })).toBe("timeout");
    expect(geolocationErrorKind(new GeolocationFailure("unsupported"))).toBe("unsupported");
    expect(geolocationErrorKind(new Error("other"))).toBe("position-unavailable");
  });

  it("has plain copy for every kind, and the denied copy explains how to allow access", () => {
    for (const message of Object.values(GEOLOCATION_MESSAGES)) {
      expect(message.title).not.toMatch(/!/);
      expect(message.body).not.toMatch(/!/);
    }
    expect(GEOLOCATION_MESSAGES["permission-denied"].body).toMatch(/Allow/);
  });

  it("builds a device location with a rounded geo: id", () => {
    expect(toDeviceLocation(51.507351, -0.127758)).toEqual({
      id: "geo:51.51,-0.13",
      name: "Current location",
      admin1: null,
      country: null,
      countryCode: null,
      latitude: 51.51,
      longitude: -0.13,
      timezone: null,
      source: "device",
    });
  });

  it("resolves with the device position", async () => {
    const location = await requestDeviceLocation(fakeGeolocation({ coords: { latitude: 40.7128, longitude: -74.006 } }));
    expect(location.id).toBe("geo:40.71,-74.01");
  });

  it("rejects with the mapped kind", async () => {
    await expect(requestDeviceLocation(fakeGeolocation({ code: 1 }))).rejects.toMatchObject({ kind: "permission-denied" });
    await expect(requestDeviceLocation(fakeGeolocation({ code: 3 }))).rejects.toMatchObject({ kind: "timeout" });
    await expect(requestDeviceLocation(undefined)).rejects.toMatchObject({ kind: "unsupported" });
  });
});
