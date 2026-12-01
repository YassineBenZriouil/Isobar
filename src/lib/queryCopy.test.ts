import { WeatherServiceError, type WeatherErrorKind } from "@/services/weather/models";
import { describeQueryError, staleReason } from "./queryCopy";

const KINDS: WeatherErrorKind[] = ["network", "timeout", "rate-limit", "not-found", "invalid-response", "unavailable"];

describe("describeQueryError", () => {
  it("has distinct copy for every error kind, naming the subject", () => {
    const titles = new Set<string>();
    for (const kind of KINDS) {
      const copy = describeQueryError(new WeatherServiceError(kind, "open-meteo", "x"), "air quality data", true);
      expect(copy.title.toLowerCase()).toContain("air quality data");
      expect(copy.title).toMatch(/\.$/);
      expect(copy.body).toMatch(/\.$/);
      expect(`${copy.title} ${copy.body}`).not.toMatch(/!|oops|sorry/i);
      titles.add(copy.title);
    }
    expect(titles.size).toBe(KINDS.length);
  });

  it("starts a sentence with the subject in capitals", () => {
    const copy = describeQueryError(new WeatherServiceError("not-found", "open-meteo", "x"), "the forecast", true);
    expect(copy.title).toBe("The forecast isn't available for this place.");
  });

  it("says the browser is offline, whatever the error", () => {
    const copy = describeQueryError(new WeatherServiceError("network", "open-meteo", "x"), "the forecast", false);
    expect(copy.title).toMatch(/^You're offline/);
    expect(copy.body).toMatch(/^Connect to the internet/);
  });

  it("handles values that are not WeatherServiceError", () => {
    expect(describeQueryError(new Error("boom"), "places", true)).toEqual({
      title: "Couldn't load places.",
      body: "Try again in a few minutes.",
    });
    expect(describeQueryError(undefined, "places", true).title).toBe("Couldn't load places.");
  });
});

describe("staleReason", () => {
  it("is null without data or when fresh", () => {
    expect(staleReason({ online: false, isError: true, hasData: false })).toBeNull();
    expect(staleReason({ online: true, isError: false, hasData: true })).toBeNull();
  });

  it("prefers offline over a failed refresh", () => {
    expect(staleReason({ online: false, isError: true, hasData: true })).toBe("offline");
    expect(staleReason({ online: true, isError: true, hasData: true })).toBe("refresh-failed");
  });
});
