import type { DailyPoint, HistoricalDay, WeatherCondition } from "@/services/weather/models";
import {
  addDays,
  daysInRange,
  isIsoDate,
  presetRange,
  rangeProblemMessage,
  sameDateLastYear,
  validateRange,
} from "./historyRange";
import { buildComparison, mean, summariseHistory } from "./historyStats";

const condition = (family: WeatherCondition["family"]): WeatherCondition => ({
  family,
  description: family,
  code: null,
  isDay: true,
});

function day(date: string, values: Partial<HistoricalDay> = {}): HistoricalDay {
  return {
    date,
    time: Date.parse(`${date}T00:00:00Z`),
    temperatureMax: 10,
    temperatureMin: 2,
    temperatureMean: 6,
    precipitationSum: 0,
    windSpeedMax: 10,
    windGustsMax: 20,
    condition: condition("cloudy"),
    ...values,
  };
}

describe("date ranges", () => {
  it("recognises real calendar dates only", () => {
    expect(isIsoDate("2026-11-24")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("24/11/2026")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });

  it("counts inclusive days across month and year ends", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysInRange("2026-11-24", "2026-11-24")).toBe(1);
    expect(daysInRange("2025-12-31", "2026-01-02")).toBe(3);
  });

  it("builds presets that end on the latest archive date", () => {
    expect(presetRange("7d", "2026-11-24")).toEqual({ startDate: "2026-11-18", endDate: "2026-11-24" });
    expect(presetRange("30d", "2026-11-24")).toEqual({ startDate: "2026-10-26", endDate: "2026-11-24" });
    expect(presetRange("90d", "2026-11-24").startDate).toBe("2026-08-27");
    expect(daysInRange(presetRange("1y", "2026-11-24").startDate, "2026-11-24")).toBe(365);
  });

  it("maps 29 February to 28 February a year earlier", () => {
    expect(sameDateLastYear("2028-02-29")).toBe("2027-02-28");
    expect(sameDateLastYear("2026-12-01")).toBe("2025-12-01");
  });
});

describe("validateRange", () => {
  const limits = { first: "1940-01-01", latest: "2026-11-24" };

  it("accepts a valid range, including a single day and 366 days", () => {
    expect(validateRange({ startDate: "2026-11-01", endDate: "2026-11-24" }, limits)).toBeNull();
    expect(validateRange({ startDate: "2026-11-24", endDate: "2026-11-24" }, limits)).toBeNull();
    expect(validateRange({ startDate: "2023-11-24", endDate: "2024-11-23" }, limits)).toBeNull();
  });

  it("rejects missing, malformed, reversed, out-of-archive and over-long ranges", () => {
    expect(validateRange({ startDate: "", endDate: "2026-11-24" }, limits)).toBe("missing");
    expect(validateRange({ startDate: "2026-02-30", endDate: "2026-11-24" }, limits)).toBe("invalid");
    expect(validateRange({ startDate: "2026-11-20", endDate: "2026-11-10" }, limits)).toBe("order");
    expect(validateRange({ startDate: "1939-12-31", endDate: "1940-01-10" }, limits)).toBe("before-first");
    expect(validateRange({ startDate: "2026-11-20", endDate: "2026-11-25" }, limits)).toBe("after-latest");
    expect(validateRange({ startDate: "2024-01-01", endDate: "2025-01-02" }, limits)).toBe("too-long");
  });

  it("explains each problem with the next step", () => {
    expect(rangeProblemMessage("order", { first: "1 Jan 1940", latest: "24 Nov 2026" })).toBe(
      "Choose a start date on or before the end date.",
    );
    expect(rangeProblemMessage("after-latest", { first: "1 Jan 1940", latest: "24 Nov 2026" })).toMatch(
      /^Choose an end date on or before 24 Nov 2026\./,
    );
  });
});

describe("summariseHistory", () => {
  const days = [
    day("2026-11-01", { temperatureMax: 12, temperatureMin: 4, precipitationSum: 3.2, windSpeedMax: 20, condition: condition("rain") }),
    day("2026-11-02", { temperatureMax: 15, temperatureMin: 1, precipitationSum: 0, windSpeedMax: 35, windGustsMax: 60 }),
    day("2026-11-03", { temperatureMax: 9, temperatureMin: -2, precipitationSum: null, condition: condition("rain") }),
    day("2026-11-04", { temperatureMax: null, temperatureMin: null, precipitationSum: 8, condition: condition("clear") }),
  ];

  it("computes means over known values only", () => {
    const s = summariseHistory(days);
    expect(s.dayCount).toBe(4);
    expect(s.meanHigh).toBe(12);
    expect(s.meanLow).toBe(1);
  });

  it("finds the extremes with their dates", () => {
    const s = summariseHistory(days);
    expect(s.warmestDay).toMatchObject({ date: "2026-11-02", value: 15 });
    expect(s.coldestNight).toMatchObject({ date: "2026-11-03", value: -2 });
    expect(s.wettestDay).toMatchObject({ date: "2026-11-04", value: 8 });
    expect(s.windiestDay).toMatchObject({ date: "2026-11-02", value: 35 });
    expect(s.strongestGust).toMatchObject({ date: "2026-11-02", value: 60 });
  });

  it("totals precipitation and counts the missing days", () => {
    const s = summariseHistory(days);
    expect(s.totalPrecipitation).toBeCloseTo(11.2);
    expect(s.missingPrecipitationDays).toBe(1);
  });

  it("counts days per condition family, most frequent first", () => {
    expect(summariseHistory(days).conditionCounts).toEqual([
      { family: "rain", count: 2 },
      { family: "clear", count: 1 },
      { family: "cloudy", count: 1 },
    ]);
  });

  it("has no wettest day when every day was dry, and no total when nothing is known", () => {
    expect(summariseHistory([day("2026-11-01"), day("2026-11-02")]).wettestDay).toBeNull();
    const unknown = summariseHistory([day("2026-11-01", { precipitationSum: null })]);
    expect(unknown.totalPrecipitation).toBeNull();
    expect(unknown.wettestDay).toBeNull();
  });

  it("handles an empty range", () => {
    const s = summariseHistory([]);
    expect(s.meanHigh).toBeNull();
    expect(s.warmestDay).toBeNull();
    expect(s.conditionCounts).toEqual([]);
  });
});

describe("forecast comparison", () => {
  it("pairs each forecast day with the same date last year", () => {
    const forecast: DailyPoint[] = ["2026-12-01", "2026-12-02"].map((date) => ({
      date,
      time: Date.parse(`${date}T00:00:00Z`),
      temperatureMax: 8,
      temperatureMin: 1,
      apparentTemperatureMax: null,
      apparentTemperatureMin: null,
      precipitationProbabilityMax: null,
      precipitationSum: null,
      windSpeedMax: null,
      windGustsMax: null,
      windDirectionDominant: null,
      uvIndexMax: null,
      sunrise: null,
      sunset: null,
      daylightDuration: null,
      condition: condition("cloudy"),
    }));
    const rows = buildComparison(forecast, [day("2025-12-01", { temperatureMax: 6, temperatureMin: 0 })]);
    expect(rows).toEqual([
      expect.objectContaining({ date: "2026-12-01", observedDate: "2025-12-01", forecastMax: 8, observedMax: 6, observedMin: 0 }),
      expect.objectContaining({ date: "2026-12-02", observedDate: "2025-12-02", observedMax: null, observedMin: null }),
    ]);
    expect(mean(rows.map((r) => r.observedMax))).toBe(6);
  });
});
