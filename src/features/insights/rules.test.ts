import type { Preferences } from "@/stores/preferences";
import {
  BASE_TIME,
  current,
  day,
  emptyHour,
  HOUR,
  hour,
  hours,
  makeAirQuality,
  makeForecast,
  TIMEZONE,
} from "@/features/forecasts/testing/makeForecast";
import {
  airQualityAboveGuideline,
  deriveInsights,
  rainSoon,
  uvElevatedToday,
  warmestHourToday,
  windIncreasing,
  type InsightContext,
} from "./rules";

const preferences: Preferences = {
  temperatureUnit: "celsius",
  windUnit: "kmh",
  precipitationUnit: "mm",
  pressureUnit: "hpa",
  distanceUnit: "km",
  timeFormat: "24h",
  forecastDays: 7,
};

// 10:20 local; hourly starts at 10:00.
const ctx: InsightContext = { now: BASE_TIME + 20 * 60_000, timezone: TIMEZONE, preferences };

const dry = () => ({ precipitationProbability: 10, precipitation: 0 });
const nullHours = (count: number) => Array.from({ length: count }, (_, i) => emptyHour(BASE_TIME + i * HOUR));

describe("rainSoon", () => {
  it("names the first hour at or above 50% with its chance and amount", () => {
    const hourly = hours(24, (i) => (i === 5 ? { precipitationProbability: 70, precipitation: 0.6 } : dry()));
    expect(rainSoon(hourly, ctx)).toEqual({
      id: "rain-soon",
      title: "Rain likely from 15:00",
      detail: "70% chance, about 0.6 mm expected.",
    });
  });

  it("counts 0.2 mm as rain even with a low or missing probability", () => {
    const hourly = hours(24, (i) => (i === 3 ? { precipitationProbability: null, precipitation: 0.2 } : dry()));
    expect(rainSoon(hourly, ctx)?.title).toBe("Rain likely from 13:00");
    expect(rainSoon(hourly, ctx)?.detail).toBe("About 0.2 mm expected.");
  });

  it("leaves out an amount of zero", () => {
    const hourly = hours(24, (i) => (i === 2 ? { precipitationProbability: 90, precipitation: 0 } : dry()));
    expect(rainSoon(hourly, ctx)?.detail).toBe("90% chance.");
  });

  it("says this hour when the current hour qualifies", () => {
    const hourly = hours(24, (i) => (i === 0 ? { precipitationProbability: 80 } : dry()));
    expect(rainSoon(hourly, ctx)?.title).toBe("Rain likely this hour");
  });

  it("ignores rain beyond the look-ahead window", () => {
    const hourly = hours(24, (i) => (i === 14 ? { precipitationProbability: 90 } : dry()));
    expect(rainSoon(hourly, ctx)).toBeNull();
    expect(rainSoon(hourly, ctx, 24)?.title).toBe("Rain likely from 00:00");
  });

  it("returns null for dry, empty or all-null data", () => {
    expect(rainSoon(hours(24, dry), ctx)).toBeNull();
    expect(rainSoon([], ctx)).toBeNull();
    expect(rainSoon(nullHours(24), ctx)).toBeNull();
  });
});

describe("warmestHourToday", () => {
  // Current conditions cooler than every hour, so the hourly values decide unless a test says otherwise.
  const cool = current({ temperature: 0, apparentTemperature: null });

  it("names the warmest remaining hour today", () => {
    const hourly = hours(24, (i) => ({ temperature: i === 4 ? 14 : 9, apparentTemperature: i === 4 ? 12 : 7 }));
    expect(warmestHourToday({ current: cool, hourly }, ctx)).toEqual({
      id: "warmest-hour",
      title: "Warmest around 14:00",
      detail: "Expected to reach 14°C, feels like 12°C.",
    });
  });

  it("does not count tomorrow's hours", () => {
    const hourly = hours(24, (i) => ({ temperature: i === 20 ? 30 : i === 2 ? 12 : 9 }));
    expect(warmestHourToday({ current: cool, hourly }, ctx)?.title).toBe("Warmest around 12:00");
  });

  it("phrases the current hour from current conditions, matching the headline", () => {
    // The 10:00 forecast says 13°, but it is 12° now; later hours stay cooler.
    const hourly = hours(24, (i) => ({ temperature: i === 0 ? 13 : 11 - i * 0.1, apparentTemperature: null }));
    const forecast = { current: current({ temperature: 12, apparentTemperature: 10 }), hourly };
    expect(warmestHourToday(forecast, ctx)).toEqual({
      id: "warmest-hour",
      title: "Warmest now, cooler later today",
      detail: "12°C now, feels like 10°C. It stays cooler for the rest of the day.",
    });
  });

  it("names a later hour when it beats the current temperature", () => {
    // The 10:00 forecast is the warmest hour, but the current reading is lower than 13:00.
    const hourly = hours(24, (i) => ({ temperature: i === 0 ? 15 : i === 3 ? 13 : 9 }));
    const forecast = { current: current({ temperature: 12 }), hourly };
    expect(warmestHourToday(forecast, ctx)?.title).toBe("Warmest around 13:00");
  });

  it("returns null with fewer than two hours of data", () => {
    expect(warmestHourToday({ current: cool, hourly: nullHours(24) }, ctx)).toBeNull();
    expect(warmestHourToday({ current: cool, hourly: [hour(0)] }, ctx)).toBeNull();
    expect(warmestHourToday({ current: cool, hourly: [] }, ctx)).toBeNull();
  });
});

describe("windIncreasing", () => {
  it("reports a rise of 15 km/h or more within 12 hours", () => {
    const forecast = {
      current: current({ windSpeed: 10 }),
      hourly: hours(24, (i) => ({ windSpeed: i === 6 ? 32 : 12, windGusts: i === 6 ? 55 : 20 })),
    };
    expect(windIncreasing(forecast, ctx)).toEqual({
      id: "wind-increasing",
      title: "Wind picking up by 16:00",
      detail: "From 10 km/h now to about 32 km/h, gusts up to 55 km/h.",
    });
  });

  it("stays quiet below the threshold", () => {
    const forecast = { current: current({ windSpeed: 10 }), hourly: hours(24, () => ({ windSpeed: 24 })) };
    expect(windIncreasing(forecast, ctx)).toBeNull();
  });

  it("falls back to the first hour when current wind is missing", () => {
    const forecast = {
      current: current({ windSpeed: null }),
      hourly: hours(24, (i) => ({ windSpeed: i === 0 ? 5 : i === 3 ? 25 : 8, windGusts: null })),
    };
    expect(windIncreasing(forecast, ctx)?.detail).toBe("From 5 km/h now to about 25 km/h.");
  });

  it("returns null without wind data", () => {
    expect(windIncreasing({ current: current({ windSpeed: null }), hourly: nullHours(24) }, ctx)).toBeNull();
    expect(windIncreasing({ current: current({ windSpeed: 10 }), hourly: [] }, ctx)).toBeNull();
  });
});

describe("uvElevatedToday", () => {
  it("reports UV 6 and above with the WHO category and peak hour", () => {
    const forecast = {
      daily: [day(0, { uvIndexMax: 7.2 })],
      hourly: hours(24, (i) => ({ uvIndex: i === 3 ? 7.2 : 2 })),
    };
    expect(uvElevatedToday(forecast, ctx)).toEqual({
      id: "uv-elevated",
      title: "UV high today",
      detail: "The UV index is expected to peak at 7 around 13:00. The WHO advises sun protection from 6.",
    });
  });

  it("uses the WHO very high and extreme bands", () => {
    expect(uvElevatedToday({ daily: [day(0, { uvIndexMax: 9 })], hourly: [] }, ctx)?.title).toBe("UV very high today");
    expect(uvElevatedToday({ daily: [day(0, { uvIndexMax: 11 })], hourly: [] }, ctx)?.title).toBe("UV extreme today");
  });

  it("omits the hour when hourly UV is missing", () => {
    const result = uvElevatedToday({ daily: [day(0, { uvIndexMax: 6 })], hourly: nullHours(24) }, ctx);
    expect(result?.detail).toBe("The UV index is expected to peak at 6. The WHO advises sun protection from 6.");
  });

  it("returns null below 6, without data or without days", () => {
    expect(uvElevatedToday({ daily: [day(0, { uvIndexMax: 5.4 })], hourly: [] }, ctx)).toBeNull();
    expect(uvElevatedToday({ daily: [day(0, { uvIndexMax: null })], hourly: [] }, ctx)).toBeNull();
    expect(uvElevatedToday({ daily: [], hourly: [] }, ctx)).toBeNull();
  });
});

describe("airQualityAboveGuideline", () => {
  it("reports PM2.5 above the WHO 2021 guideline with the European AQI", () => {
    const aq = makeAirQuality({
      pollutants: { ...makeAirQuality().pollutants, pm2_5: 22 },
      european: { standard: "european", value: 45, category: "Moderate", scaleMax: 100 },
    });
    expect(airQualityAboveGuideline(aq)).toEqual({
      id: "air-quality",
      title: "PM2.5 above the WHO guideline",
      detail: "PM2.5 is 22 µg/m³. The WHO 24-hour guideline is 15. The European AQI is 45 (moderate).",
    });
  });

  it("names both particle sizes when both exceed", () => {
    const aq = makeAirQuality({ pollutants: { ...makeAirQuality().pollutants, pm2_5: 30, pm10: 60 } });
    expect(airQualityAboveGuideline(aq)).toMatchObject({
      title: "Particle levels above the WHO guideline",
      detail: "PM2.5 is 30 µg/m³ and PM10 is 60 µg/m³. The WHO 24-hour guidelines are 15 and 45. The European AQI is 18 (good).",
    });
  });

  it("reports a poor European AQI even with particles under the guideline", () => {
    const aq = makeAirQuality({ european: { standard: "european", value: 65, category: "Poor", scaleMax: 100 } });
    expect(airQualityAboveGuideline(aq)).toEqual({
      id: "air-quality",
      title: "Air quality poor",
      detail: "The European AQI is 65 (poor).",
    });
  });

  it("returns null for clean air, missing values or no bundle", () => {
    expect(airQualityAboveGuideline(makeAirQuality())).toBeNull();
    expect(airQualityAboveGuideline(undefined)).toBeNull();
    expect(
      airQualityAboveGuideline(
        makeAirQuality({
          european: { standard: "european", value: null, category: null, scaleMax: 100 },
          pollutants: {
            pm2_5: null,
            pm10: null,
            carbon_monoxide: null,
            nitrogen_dioxide: null,
            ozone: null,
            sulphur_dioxide: null,
          },
        }),
      ),
    ).toBeNull();
  });
});

describe("deriveInsights", () => {
  it("returns nothing for a fallback bundle with no hourly or daily data", () => {
    const forecast = makeForecast({ hourly: [], daily: [], isFallback: true });
    expect(deriveInsights(forecast, undefined, ctx)).toEqual([]);
  });

  it("orders time-sensitive insights first", () => {
    const forecast = makeForecast({
      current: current({ temperature: 9 }),
      hourly: hours(24, (i) => ({ precipitationProbability: i === 2 ? 60 : 0, temperature: i === 3 ? 13 : 9 })),
    });
    expect(deriveInsights(forecast, makeAirQuality(), ctx).map((insight) => insight.id)).toEqual([
      "rain-soon",
      "warmest-hour",
    ]);
  });
});
