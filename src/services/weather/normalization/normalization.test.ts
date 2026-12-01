// @vitest-environment node
import { describe, expect, it } from "vitest";
import { aqiCategory, aqiReading } from "./aqi";
import { conditionFromOwm, owmFamily } from "./owm";
import { addDays, localDateFromEpoch, offsetTimezone, todayIn } from "./time";
import { conditionFromWmo } from "./wmo";

describe("WMO codes", () => {
  it("maps codes to families with sentence-case descriptions", () => {
    expect(conditionFromWmo(53, true)).toEqual({ family: "drizzle", description: "Moderate drizzle", code: 53, isDay: true });
    expect(conditionFromWmo(66, false).family).toBe("freezing-rain");
    expect(conditionFromWmo(81, true).family).toBe("showers");
    expect(conditionFromWmo(86, true).family).toBe("snow-showers");
    expect(conditionFromWmo(99, true).family).toBe("thunderstorm");
    expect(conditionFromWmo(2, true).family).toBe("partly-cloudy");
  });

  it("treats null and unknown codes as unknown, never guessing", () => {
    expect(conditionFromWmo(null, true)).toMatchObject({ family: "unknown", code: null });
    expect(conditionFromWmo(42, true)).toMatchObject({ family: "unknown", code: 42 });
  });
});

describe("OpenWeatherMap condition ids", () => {
  it.each([
    [211, "thunderstorm"],
    [301, "drizzle"],
    [501, "rain"],
    [511, "freezing-rain"],
    [521, "showers"],
    [601, "snow"],
    [611, "freezing-rain"],
    [621, "snow-showers"],
    [741, "fog"],
    [781, "unknown"],
    [800, "clear"],
    [802, "partly-cloudy"],
    [804, "cloudy"],
  ] as const)("%i → %s", (id, family) => {
    expect(owmFamily(id)).toBe(family);
  });

  it("sentence-cases the description and reads day/night from the icon", () => {
    expect(conditionFromOwm(501, "moderate rain", "10n")).toEqual({
      family: "rain",
      description: "Moderate rain",
      code: 501,
      isDay: false,
    });
  });
});

describe("AQI categories", () => {
  it("uses the EEA bands", () => {
    expect(aqiCategory("european", 0)).toEqual({ label: "Good", level: 0 });
    expect(aqiCategory("european", 20)?.label).toBe("Good");
    expect(aqiCategory("european", 27)?.label).toBe("Fair");
    expect(aqiCategory("european", 52)?.label).toBe("Moderate");
    expect(aqiCategory("european", 100)?.label).toBe("Very poor");
    expect(aqiCategory("european", 140)).toEqual({ label: "Extremely poor", level: 5 });
  });

  it("uses the US EPA breakpoints", () => {
    expect(aqiCategory("us", 50)?.label).toBe("Good");
    expect(aqiCategory("us", 51)?.label).toBe("Moderate");
    expect(aqiCategory("us", 101)?.label).toBe("Unhealthy for sensitive groups");
    expect(aqiCategory("us", 151)?.label).toBe("Unhealthy");
    expect(aqiCategory("us", 201)?.label).toBe("Very unhealthy");
    expect(aqiCategory("us", 301)?.label).toBe("Hazardous");
    expect(aqiCategory("us", 650)?.label).toBe("Hazardous");
  });

  it("returns no category for missing values", () => {
    expect(aqiCategory("us", null)).toBeNull();
    expect(aqiReading("european", null)).toEqual({ standard: "european", value: null, category: null, scaleMax: 100 });
    expect(aqiReading("us", 30).scaleMax).toBe(500);
  });
});

describe("time helpers", () => {
  it("derives the local date of a daily entry from the response offset", () => {
    // Sydney daily[0] from a real response: local midnight 2026-12-01 at UTC+11.
    expect(localDateFromEpoch(1796043600, 39600)).toBe("2026-12-01");
    // New York local midnight 2026-12-01 at UTC−5.
    expect(localDateFromEpoch(1796101200, -18000)).toBe("2026-12-01");
  });

  it("computes today in the location's zone", () => {
    const now = Date.UTC(2026, 11, 1, 20, 0); // 20:00 UTC = 07:00 next day in Sydney
    expect(todayIn("Australia/Sydney", now)).toBe("2026-12-02");
    expect(todayIn("America/Los_Angeles", now)).toBe("2026-12-01");
    expect(todayIn(null, now)).toBe("2026-12-01");
  });

  it("adds days across month boundaries and formats offsets", () => {
    expect(addDays("2026-12-01", -7)).toBe("2026-11-24");
    expect(offsetTimezone(19800)).toBe("+05:30");
    expect(offsetTimezone(-18000)).toBe("-05:00");
  });
});
