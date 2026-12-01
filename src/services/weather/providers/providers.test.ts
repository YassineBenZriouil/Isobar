// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { WeatherServiceError, type GeoLocation } from "@/services/weather/models";
import { jsonResponse, stubFetch } from "../__fixtures__/mockFetch";
import {
  airQualityLondon,
  airQualityNewYork,
  archiveLondonEra5,
  forecastSydney,
  gridTwoPoints,
  openWeatherMapCurrent,
  radarMaps,
} from "../__fixtures__/responses";
import {
  ARCHIVE_LAG_DAYS,
  clampHistoryRange,
  fetchGrid,
  fetchHistory,
  gridPoints,
  latestArchiveDate,
  MAX_GRID_POINTS,
  openMeteoForecastProvider,
} from "./openMeteo.provider";
import { fetchAirQuality } from "./openMeteoAirQuality.provider";
import { createOpenWeatherMapProvider } from "./openWeatherMap.provider";
import { fetchRadarFrames } from "./rainViewer.provider";

const sydney: GeoLocation = {
  id: "geonames:2147714",
  name: "Sydney",
  admin1: "New South Wales",
  country: "Australia",
  countryCode: "AU",
  latitude: -33.87,
  longitude: 151.21,
  timezone: "Australia/Sydney",
  source: "search",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Open-Meteo forecast", () => {
  it("requests unixtime + auto timezone and normalises epochs to ms", async () => {
    const urls = stubFetch(jsonResponse(forecastSydney));
    const bundle = await openMeteoForecastProvider.getForecast({ location: sydney, days: 14 });

    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("timeformat")).toBe("unixtime");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("forecast_days")).toBe("14");
    expect(url.searchParams.get("forecast_hours")).toBe("48");

    expect(bundle.timezone).toBe("Australia/Sydney");
    expect(bundle.utcOffsetSeconds).toBe(39600);
    expect(bundle.current.time).toBe(1796123700 * 1000);
    expect(bundle.current.condition).toEqual({ family: "clear", description: "Clear sky", code: 0, isDay: false });
    expect(bundle.hourly[0]?.time).toBe(1796122800 * 1000);
    expect(bundle.daily.map((d) => d.date)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(bundle.daily[0]?.time).toBe(1796043600 * 1000);
    expect(bundle.daily[0]?.sunrise).toBe(1796063853 * 1000);
    expect(bundle.provenance).toMatchObject({ provider: "open-meteo", attribution: "Weather data by Open-Meteo.com" });
    expect(bundle.isFallback).toBe(false);
  });

  it("keeps nulls inside series as null, including missing weather codes", async () => {
    const text = JSON.stringify(forecastSydney)
      .replace('"temperature_2m":[19.5,19.2,18.9]', '"temperature_2m":[19.5,null,18.9]')
      .replace('"weather_code":[0,0,0]', '"weather_code":[0,null,0]')
      .replace('"sunrise":[1796063853,1796150244]', '"sunrise":[null,1796150244]');
    stubFetch(jsonResponse(text));
    const bundle = await openMeteoForecastProvider.getForecast({ location: sydney, days: 7 });
    expect(bundle.hourly[1]?.temperature).toBeNull();
    expect(bundle.hourly[1]?.condition.family).toBe("unknown");
    expect(bundle.hourly[2]?.temperature).toBe(18.9);
    expect(bundle.daily[0]?.sunrise).toBeNull();
  });

  it("rejects a response missing a whole block as invalid-response", async () => {
    stubFetch(jsonResponse({ latitude: 1, longitude: 2, timezone: "GMT", utc_offset_seconds: 0 }));
    await expect(openMeteoForecastProvider.getForecast({ location: sydney, days: 7 })).rejects.toMatchObject({
      kind: "invalid-response",
    });
  });
});

describe("Open-Meteo air quality", () => {
  it("normalises pollutants and AQI categories", async () => {
    stubFetch(jsonResponse(airQualityLondon));
    const bundle = await fetchAirQuality(sydney);
    expect(bundle.european).toEqual({ standard: "european", value: 27, category: "Fair", scaleMax: 100 });
    expect(bundle.us).toEqual({ standard: "us", value: 30, category: "Good", scaleMax: 500 });
    expect(bundle.pollutants.carbon_monoxide).toBe(160);
    expect(bundle.hourly).toHaveLength(3);
    expect(bundle.timezone).toBe("Europe/London");
  });

  it("keeps a covered location's zero pollen (Europe, out of season)", async () => {
    stubFetch(jsonResponse(airQualityLondon));
    expect((await fetchAirQuality(sydney)).pollen).toEqual({ alder: 0, birch: 0, grass: 0, mugwort: 0, olive: 0, ragweed: 0 });
  });

  it("returns pollen: null when every pollen value is null (no coverage)", async () => {
    stubFetch(jsonResponse(airQualityNewYork));
    const bundle = await fetchAirQuality(sydney);
    expect(bundle.pollen).toBeNull();
    expect(bundle.us.value).toBe(27);
  });
});

describe("Open-Meteo archive", () => {
  const now = Date.UTC(2026, 11, 1, 11, 0);

  it("lags the archive by ARCHIVE_LAG_DAYS in the location's zone", () => {
    expect(ARCHIVE_LAG_DAYS).toBe(7);
    expect(latestArchiveDate("Europe/London", now)).toBe("2026-11-24");
  });

  it("clamps the end date and rejects ranges that are entirely too recent", () => {
    expect(clampHistoryRange("2026-11-01", "2026-11-30", "Europe/London", now)).toEqual({
      startDate: "2026-11-01",
      endDate: "2026-11-24",
    });
    expect(() => clampHistoryRange("2026-11-28", "2026-11-30", "Europe/London", now)).toThrow(WeatherServiceError);
    expect(() => clampHistoryRange("not-a-date", "2026-11-30", "Europe/London", now)).toThrow(WeatherServiceError);
  });

  it("normalises ERA5 days and keeps trailing nulls", async () => {
    const urls = stubFetch(jsonResponse(archiveLondonEra5));
    const bundle = await fetchHistory({ location: sydney, startDate: "2026-11-22", endDate: "2026-11-23" });
    expect(new URL(urls[0] ?? "").searchParams.get("models")).toBe("era5");
    expect(bundle.kind).toBe("observed");
    expect(bundle.days.map((d) => d.date)).toEqual(["2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26"]);
    expect(bundle.days[3]?.temperatureMax).toBeNull();
    expect(bundle.days[3]?.temperatureMean).toBe(4.6);
    expect(bundle.days[4]?.condition.family).toBe("unknown");
  });
});

describe("map grid", () => {
  it("samples at most 40 points inside the bounds", () => {
    const points = gridPoints({ north: 60, south: 40, east: 20, west: -10 });
    expect(points.length).toBeGreaterThan(20);
    expect(points.length).toBeLessThanOrEqual(MAX_GRID_POINTS);
    for (const p of points) {
      expect(p.latitude).toBeGreaterThan(40);
      expect(p.latitude).toBeLessThan(60);
      expect(p.longitude).toBeGreaterThan(-10);
      expect(p.longitude).toBeLessThan(20);
    }
  });

  it("handles bounds crossing the antimeridian", () => {
    const points = gridPoints({ north: 10, south: -10, east: -170, west: 170 });
    expect(points.length).toBeGreaterThan(0);
    for (const p of points) expect(Math.abs(p.longitude)).toBeGreaterThanOrEqual(170);
  });

  it("maps a multi-coordinate response back onto the requested points", async () => {
    // Two points exactly: a 1-row, 2-column grid over a wide, short box.
    const bounds = { north: 0.1, south: -0.1, east: 10, west: -10 };
    expect(gridPoints(bounds, 2)).toHaveLength(2);
    const urls = stubFetch(jsonResponse(gridTwoPoints));
    const bundle = await fetchGrid(bounds, { maxPoints: 2 });
    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("latitude")).toBe("0,0");
    expect(url.searchParams.get("longitude")).toBe("-5,5");
    expect(bundle.samples).toHaveLength(2);
    expect(bundle.samples[0]).toEqual({
      latitude: 0,
      longitude: -5,
      temperature: 11.4,
      windSpeed: 18.7,
      windDirection: 202,
      cloudCover: 100,
      precipitation: 0.05,
    });
    expect(bundle.samples[1]).toMatchObject({ latitude: 0, longitude: 5 });
    expect(bundle.provenance.provider).toBe("open-meteo");
  });

  it("rejects a response with a different number of locations", async () => {
    stubFetch(jsonResponse(gridTwoPoints));
    await expect(fetchGrid({ north: 60, south: 40, east: 20, west: -10 })).rejects.toMatchObject({ kind: "invalid-response" });
  });
});

describe("OpenWeatherMap", () => {
  it("normalises current conditions, converts m/s to km/h and marks the fallback", async () => {
    const urls = stubFetch(jsonResponse(openWeatherMapCurrent));
    const bundle = await createOpenWeatherMapProvider("test-key").getForecast({ location: sydney, days: 7 });
    expect(new URL(urls[0] ?? "").searchParams.get("units")).toBe("metric");
    expect(bundle.isFallback).toBe(true);
    expect(bundle.current.temperature).toBe(25.33);
    expect(bundle.current.windSpeed).toBeCloseTo(2.232);
    expect(bundle.current.precipitation).toBe(3.16);
    expect(bundle.current.uvIndex).toBeNull();
    expect(bundle.current.condition).toMatchObject({ family: "rain", description: "Moderate rain", isDay: true });
    expect(bundle.hourly).toEqual([]);
    expect(bundle.daily).toEqual([]);
    expect(bundle.unsupported).toContain("uvIndex");
    expect(bundle.timezone).toBe("Australia/Sydney");
    expect(bundle.provenance.provider).toBe("openweathermap");
  });

  it("falls back to an offset zone when the place has no IANA zone", async () => {
    stubFetch(jsonResponse(openWeatherMapCurrent));
    const bundle = await createOpenWeatherMapProvider("k").getForecast({ location: { ...sydney, timezone: null }, days: 7 });
    expect(bundle.timezone).toBe("+02:00");
  });
});

describe("RainViewer", () => {
  it("builds 256px scheme-2 tile templates and caps zoom at 7", async () => {
    stubFetch(jsonResponse(radarMaps));
    const bundle = await fetchRadarFrames();
    expect(bundle.frames).toHaveLength(3);
    expect(bundle.frames[0]?.tileUrl).toMatch(
      /^https:\/\/tilecache\.rainviewer\.com\/v2\/radar\/[0-9a-f]+\/256\/\{z\}\/\{x\}\/\{y\}\/2\/1_0\.png$/,
    );
    expect(bundle.frames[0]?.time).toBe(1796122200 * 1000);
    expect(bundle.maxZoom).toBe(7);
    expect(bundle.provenance.attribution).toBe("Weather data by RainViewer");
  });
});
