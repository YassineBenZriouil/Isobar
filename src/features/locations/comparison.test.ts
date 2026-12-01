import type { ForecastBundle, HourlyPoint } from "@/services/weather/models";
import { MAX_COMPARE, buildChartRows, canCompare, pruneComparison, toggleComparison } from "./comparison";

describe("comparison selection", () => {
  it("adds and removes places in order", () => {
    expect(toggleComparison([], "a")).toEqual({ selected: ["a"], limited: false });
    expect(toggleComparison(["a", "b"], "c").selected).toEqual(["a", "b", "c"]);
    expect(toggleComparison(["a", "b", "c"], "b").selected).toEqual(["a", "c"]);
  });

  it("refuses a fifth place and says so", () => {
    const full = ["a", "b", "c", "d"];
    expect(full).toHaveLength(MAX_COMPARE);
    expect(toggleComparison(full, "e")).toEqual({ selected: full, limited: true });
    // Removing still works when full.
    expect(toggleComparison(full, "a")).toEqual({ selected: ["b", "c", "d"], limited: false });
  });

  it("needs 2 to 4 places", () => {
    expect(canCompare(["a"])).toBe(false);
    expect(canCompare(["a", "b"])).toBe(true);
    expect(canCompare(["a", "b", "c", "d"])).toBe(true);
    expect(canCompare(["a", "b", "c", "d", "e"])).toBe(false);
  });

  it("drops places that are no longer available", () => {
    expect(pruneComparison(["a", "x", "b"], ["a", "b", "c"])).toEqual(["a", "b"]);
  });
});

describe("buildChartRows", () => {
  const hour = (temperature: number | null): HourlyPoint => ({
    time: 0,
    temperature,
    apparentTemperature: null,
    precipitationProbability: null,
    precipitation: null,
    windSpeed: null,
    windGusts: null,
    windDirection: null,
    humidity: null,
    cloudCover: null,
    uvIndex: null,
    visibility: null,
    condition: { family: "clear", description: "Clear", code: 0, isDay: true },
  });
  const bundle = (temps: (number | null)[]): Pick<ForecastBundle, "hourly"> => ({ hourly: temps.map(hour) });

  it("aligns series by hours from now and converts units", () => {
    const rows = buildChartRows(
      [bundle([0, 10, null]), undefined, bundle([100])].map((item) =>
        item === undefined ? undefined : { ...emptyBundle, ...item },
      ),
      "fahrenheit",
      2,
    );
    expect(rows).toEqual([
      { hour: 0, s0: 32, s1: null, s2: 212 },
      { hour: 1, s0: 50, s1: null, s2: null },
      { hour: 2, s0: null, s1: null, s2: null },
    ]);
  });
});

const emptyBundle: ForecastBundle = {
  latitude: 0,
  longitude: 0,
  timezone: "UTC",
  utcOffsetSeconds: 0,
  current: {
    time: 0,
    temperature: null,
    apparentTemperature: null,
    humidity: null,
    pressure: null,
    visibility: null,
    windSpeed: null,
    windDirection: null,
    windGusts: null,
    cloudCover: null,
    uvIndex: null,
    precipitation: null,
    condition: { family: "unknown", description: "", code: null, isDay: true },
  },
  hourly: [],
  daily: [],
  provenance: {
    provider: "open-meteo",
    product: "test",
    fetchedAt: 0,
    attribution: "Weather data by Open-Meteo.com",
    attributionUrl: "https://open-meteo.com/",
  },
  isFallback: false,
  unsupported: [],
};
