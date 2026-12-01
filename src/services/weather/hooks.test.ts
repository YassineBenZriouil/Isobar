import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, stubFetch } from "./__fixtures__/mockFetch";
import { forecastSydney } from "./__fixtures__/responses";
import { useForecast, useLocationSearch, weatherKeys } from "./hooks";
import type { GeoLocation } from "./models";

const sydney: GeoLocation = {
  id: "geonames:2147714",
  name: "Sydney",
  admin1: null,
  country: "Australia",
  countryCode: "AU",
  latitude: -33.868_82,
  longitude: 151.207_32,
  timezone: "Australia/Sydney",
  source: "search",
};
const paris: GeoLocation = { ...sydney, id: "geonames:2988507", name: "Paris", latitude: 48.853, longitude: 2.349 };

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("query keys", () => {
  it("round coordinates to 2 decimals", () => {
    expect(weatherKeys.forecast(sydney, 7)).toEqual(["weather", "forecast", "-33.87,151.21", 7]);
    expect(weatherKeys.forecast({ ...sydney, latitude: -33.871 }, 7)).toEqual(weatherKeys.forecast(sydney, 7));
  });
});

describe("useForecast", () => {
  it("is idle while the location is null", () => {
    const urls = stubFetch();
    const { result } = renderHook(() => useForecast(null, { days: 7 }), { wrapper: wrapper() });
    expect(result.current.fetchStatus).toBe("idle");
    expect(urls).toHaveLength(0);
  });

  it("keeps data when only the day count changes, but not when the place changes", async () => {
    stubFetch(jsonResponse(forecastSydney), jsonResponse(forecastSydney), jsonResponse(forecastSydney));
    const { result, rerender } = renderHook(
      ({ location, days }: { location: GeoLocation; days: 7 | 14 }) => useForecast(location, { days }),
      { wrapper: wrapper(), initialProps: { location: sydney, days: 7 } },
    );
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    rerender({ location: sydney, days: 14 });
    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.data?.timezone).toBe("Australia/Sydney");
    await waitFor(() => {
      expect(result.current.isPlaceholderData).toBe(false);
    });

    rerender({ location: paris, days: 14 });
    expect(result.current.data).toBeUndefined();
    expect(result.current.isPending).toBe(true);
  });
});

describe("useLocationSearch", () => {
  it("is disabled below two characters", () => {
    const urls = stubFetch();
    const { result } = renderHook(() => useLocationSearch(" p "), { wrapper: wrapper() });
    expect(result.current.fetchStatus).toBe("idle");
    expect(urls).toHaveLength(0);
  });
});
