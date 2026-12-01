import { WeatherServiceError } from "@/services/weather/models";
import {
  compareWithGuideline,
  defaultStandard,
  pollenLevel,
  POLLUTANTS,
  trendExtremes,
  uvCategory,
  WHO_GUIDELINES,
} from "./airQuality";
import { errorCopy, staleReason } from "./queryState";

describe("defaultStandard", () => {
  it("uses the US AQI in the United States and the European index elsewhere", () => {
    expect(defaultStandard({ countryCode: "US" })).toBe("us");
    expect(defaultStandard({ countryCode: "us" })).toBe("us");
    expect(defaultStandard({ countryCode: "GB" })).toBe("european");
    expect(defaultStandard({ countryCode: null })).toBe("european");
    expect(defaultStandard(null)).toBe("european");
  });
});

describe("WHO guideline comparison", () => {
  it("has a WHO 2021 guideline for every pollutant shown", () => {
    for (const p of POLLUTANTS) expect(WHO_GUIDELINES[p.id].value).toBeGreaterThan(0);
    expect(WHO_GUIDELINES.pm2_5.value).toBe(15);
    expect(WHO_GUIDELINES.pm10.value).toBe(45);
    expect(WHO_GUIDELINES.nitrogen_dioxide.value).toBe(25);
    expect(WHO_GUIDELINES.ozone).toEqual({ value: 100, averaging: "8-hour mean" });
    expect(WHO_GUIDELINES.sulphur_dioxide.value).toBe(40);
    expect(WHO_GUIDELINES.carbon_monoxide.value).toBe(4000);
  });

  it("is above only when strictly over the guideline", () => {
    expect(compareWithGuideline("pm2_5", 15.1)).toBe("above");
    expect(compareWithGuideline("pm2_5", 15)).toBe("at-or-below");
    expect(compareWithGuideline("pm2_5", 0)).toBe("at-or-below");
    expect(compareWithGuideline("ozone", 101)).toBe("above");
  });

  it("never treats missing data as within the guideline", () => {
    expect(compareWithGuideline("pm10", null)).toBe("unknown");
    expect(compareWithGuideline("pm10", Number.NaN)).toBe("unknown");
    expect(compareWithGuideline("pm10", -1)).toBe("unknown");
  });
});

describe("pollenLevel", () => {
  it("maps tree pollen on the NAB scale", () => {
    expect(pollenLevel("tree", 0)).toBe("None");
    expect(pollenLevel("tree", 0.4)).toBe("None");
    expect(pollenLevel("tree", 1)).toBe("Low");
    expect(pollenLevel("tree", 14)).toBe("Low");
    expect(pollenLevel("tree", 15)).toBe("Moderate");
    expect(pollenLevel("tree", 90)).toBe("High");
    expect(pollenLevel("tree", 1500)).toBe("Very high");
  });

  it("maps grass and weed pollen on their own thresholds", () => {
    expect(pollenLevel("grass", 4)).toBe("Low");
    expect(pollenLevel("grass", 5)).toBe("Moderate");
    expect(pollenLevel("grass", 20)).toBe("High");
    expect(pollenLevel("grass", 200)).toBe("Very high");
    expect(pollenLevel("weed", 9)).toBe("Low");
    expect(pollenLevel("weed", 10)).toBe("Moderate");
    expect(pollenLevel("weed", 50)).toBe("High");
    expect(pollenLevel("weed", 500)).toBe("Very high");
  });

  it("returns null for missing values", () => {
    expect(pollenLevel("grass", null)).toBeNull();
  });
});

describe("uvCategory", () => {
  it("follows the WHO bands after rounding", () => {
    expect(uvCategory(0)?.label).toBe("Low");
    expect(uvCategory(2.4)?.label).toBe("Low");
    expect(uvCategory(2.5)?.label).toBe("Moderate");
    expect(uvCategory(6)?.label).toBe("High");
    expect(uvCategory(8)?.label).toBe("Very high");
    expect(uvCategory(11)?.label).toBe("Extreme");
    expect(uvCategory(null)).toBeNull();
  });

  it("gives one plain sentence of advice", () => {
    expect(uvCategory(1)?.advice).toBe("No sun protection is needed.");
    expect(uvCategory(9)?.advice).toMatch(/^Avoid being outside around midday\./);
  });
});

describe("trendExtremes", () => {
  it("skips missing points and keeps the first time of the maximum", () => {
    const points = [
      { time: 1, v: null },
      { time: 2, v: 12 },
      { time: 3, v: 30 },
      { time: 4, v: 30 },
      { time: 5, v: 5 },
    ];
    expect(trendExtremes(points, (p) => p.v)).toEqual({ min: 5, max: 30, maxTime: 3, count: 4 });
    expect(trendExtremes([{ time: 1, v: null }], (p) => p.v)).toBeNull();
  });
});

describe("query state", () => {
  it("has no stale reason without data or when fresh", () => {
    expect(staleReason({ data: undefined, isRefetchError: true, fetchStatus: "idle" })).toBeNull();
    expect(staleReason({ data: {}, isRefetchError: false, fetchStatus: "idle" })).toBeNull();
  });

  it("flags failed refreshes and paused (offline) queries", () => {
    expect(staleReason({ data: {}, isRefetchError: true, fetchStatus: "idle" })).toBe("refresh-failed");
    expect(staleReason({ data: {}, isRefetchError: false, fetchStatus: "paused" })).toBe("offline");
  });

  it("says what happened and what to do for each error kind", () => {
    const error = new WeatherServiceError("network", "open-meteo", "x");
    expect(errorCopy(error.kind, "air quality data")).toEqual({
      title: "Couldn't load air quality data.",
      body: "Check your connection and try again.",
    });
    expect(errorCopy("rate-limit", "x").body).toBe("Wait a minute, then try again.");
  });
});
