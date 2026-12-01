// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { WeatherServiceError, type ForecastBundle, type GeoLocation, type WeatherErrorKind } from "./models";
import { forecastProviders, getForecast, openWeatherMapKey } from "./providerRegistry";
import type { ForecastProvider } from "./weatherProvider.interface";

const london: GeoLocation = {
  id: "geonames:2643743",
  name: "London",
  admin1: "England",
  country: "United Kingdom",
  countryCode: "GB",
  latitude: 51.51,
  longitude: -0.13,
  timezone: "Europe/London",
  source: "search",
};

function bundle(provider: "open-meteo" | "openweathermap"): ForecastBundle {
  return {
    latitude: 51.51,
    longitude: -0.13,
    timezone: "Europe/London",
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
      condition: { family: "unknown", description: "Not available", code: null, isDay: true },
    },
    hourly: [],
    daily: [],
    provenance: { provider, product: provider, fetchedAt: 0, attribution: "", attributionUrl: "" },
    isFallback: provider === "openweathermap",
    unsupported: [],
  };
}

function failing(kind: WeatherErrorKind, id: "open-meteo" | "openweathermap" = "open-meteo"): ForecastProvider {
  return { id, getForecast: () => Promise.reject(new WeatherServiceError(kind, id, kind)) };
}

function working(id: "open-meteo" | "openweathermap"): ForecastProvider {
  return { id, getForecast: () => Promise.resolve(bundle(id)) };
}

/** A working fallback plus a spy on how often it was asked. */
function spiedFallback(): { provider: ForecastProvider; calls: () => number } {
  const getForecast = vi.fn(() => Promise.resolve(bundle("openweathermap")));
  return { provider: { id: "openweathermap", getForecast }, calls: () => getForecast.mock.calls.length };
}

describe("openWeatherMapKey", () => {
  it("is null when unset or blank", () => {
    expect(openWeatherMapKey({})).toBeNull();
    expect(openWeatherMapKey({ VITE_OPENWEATHERMAP_API_KEY: "  " })).toBeNull();
    expect(openWeatherMapKey({ VITE_OPENWEATHERMAP_API_KEY: "abc" })).toBe("abc");
  });

  it("enables the fallback only with a key", () => {
    expect(forecastProviders(null).fallback).toBeNull();
    expect(forecastProviders("abc").fallback?.id).toBe("openweathermap");
    expect(forecastProviders(null).primary.id).toBe("open-meteo");
  });
});

describe("getForecast", () => {
  const request = { location: london, days: 7 as const };

  it("uses the primary when it works", async () => {
    const fallback = spiedFallback();
    const result = await getForecast(request, { primary: working("open-meteo"), fallback: fallback.provider });
    expect(result.provenance.provider).toBe("open-meteo");
    expect(fallback.calls()).toBe(0);
  });

  it.each(["network", "timeout", "rate-limit", "unavailable"] as const)("falls back on %s when a key is set", async (kind) => {
    const result = await getForecast(request, { primary: failing(kind), fallback: working("openweathermap") });
    expect(result.isFallback).toBe(true);
    expect(result.provenance.provider).toBe("openweathermap");
  });

  it("does not fall back without a key", async () => {
    await expect(getForecast(request, { primary: failing("timeout"), fallback: null })).rejects.toMatchObject({
      kind: "timeout",
      provider: "open-meteo",
    });
  });

  it.each(["not-found", "invalid-response"] as const)("does not fall back on %s", async (kind) => {
    const fallback = spiedFallback();
    await expect(getForecast(request, { primary: failing(kind), fallback: fallback.provider })).rejects.toMatchObject({ kind });
    expect(fallback.calls()).toBe(0);
  });

  it("throws the primary error when the fallback fails too", async () => {
    await expect(
      getForecast(request, { primary: failing("unavailable"), fallback: failing("rate-limit", "openweathermap") }),
    ).rejects.toMatchObject({ kind: "unavailable", provider: "open-meteo" });
  });

  it("does not fall back after a cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    const fallback = spiedFallback();
    await expect(
      getForecast({ ...request, signal: controller.signal }, { primary: failing("network"), fallback: fallback.provider }),
    ).rejects.toBeInstanceOf(WeatherServiceError);
    expect(fallback.calls()).toBe(0);
  });
});
