import { skipToken, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { MIN_SEARCH_LENGTH, searchPlaces } from "@/services/geocoding/geocoding.service";
import {
  WeatherServiceError,
  type AirQualityBundle,
  type ForecastBundle,
  type GeoLocation,
  type GridBundle,
  type HistoryBundle,
  type MapBounds,
  type RadarBundle,
} from "@/services/weather/models";
import { getForecast } from "./providerRegistry";
import { fetchGrid, fetchHistory } from "./providers/openMeteo.provider";
import { fetchAirQuality } from "./providers/openMeteoAirQuality.provider";
import { fetchRadarFrames } from "./providers/rainViewer.provider";
import type { ForecastDays } from "./weatherProvider.interface";

export type { ForecastDays } from "./weatherProvider.interface";
export { ARCHIVE_LAG_DAYS, ARCHIVE_FIRST_DATE, latestArchiveDate } from "./providers/openMeteo.provider";
export { aqiCategory } from "./normalization/aqi";
export { MIN_SEARCH_LENGTH } from "@/services/geocoding/geocoding.service";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/**
 * How long each kind of data counts as fresh (no refetch on mount/focus while fresh):
 * - forecast 10 min: Open-Meteo's current block is 15-minutely, models update hourly at best.
 * - air quality 30 min: CAMS values are hourly.
 * - history 24 h: ERA5 updates once a day and past days never change after that.
 * - geocoding 1 day: place records are effectively static.
 * - radar 5 min: RainViewer publishes a new frame every 10 min; 5 min halves the worst-case lag.
 * - grid 15 min: map overlays are coarse and each request counts as many calls (one per point).
 */
export const STALE_TIME = {
  forecast: 10 * MINUTE,
  airQuality: 30 * MINUTE,
  history: DAY,
  geocoding: DAY,
  radar: 5 * MINUTE,
  grid: 15 * MINUTE,
} as const;

/** Coordinates in query keys (and requests) are rounded to 2 decimals (~1 km) so a place dedupes. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

function rounded(location: GeoLocation): GeoLocation {
  return { ...location, latitude: roundCoordinate(location.latitude), longitude: roundCoordinate(location.longitude) };
}

export const weatherKeys = {
  forecast: (location: GeoLocation | null, days: ForecastDays) =>
    ["weather", "forecast", placeKey(location), days] as const,
  airQuality: (location: GeoLocation | null) => ["weather", "air-quality", placeKey(location)] as const,
  history: (location: GeoLocation | null, startDate: string, endDate: string) =>
    ["weather", "history", placeKey(location), startDate, endDate] as const,
  locationSearch: (query: string) => ["geocoding", "search", normalizeQuery(query)] as const,
  radar: () => ["weather", "radar"] as const,
  grid: (bounds: MapBounds | null) =>
    [
      "weather",
      "grid",
      bounds === null
        ? null
        : `${roundCoordinate(bounds.north)},${roundCoordinate(bounds.south)},${roundCoordinate(bounds.east)},${roundCoordinate(bounds.west)}`,
    ] as const,
};

/** "lat,lon" rounded, or null. A string keeps "same place?" comparisons trivial. */
function placeKey(location: GeoLocation | null): string | null {
  return location === null ? null : `${roundCoordinate(location.latitude)},${roundCoordinate(location.longitude)}`;
}

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

/** Retry transient failures twice; a 404 or a malformed response will not fix itself. */
function retryTransient(failureCount: number, error: unknown): boolean {
  if (!(error instanceof WeatherServiceError)) return false;
  // A timeout already waited the full request timeout; retrying would triple the wait.
  if (error.kind === "not-found" || error.kind === "invalid-response" || error.kind === "timeout") return false;
  return failureCount < 2;
}

/**
 * Keep the previous result visible during a refetch only when it is for the same place
 * (e.g. 7 → 14 days, or a new history range). Switching places shows the loading state:
 * the old city's numbers under the new city's name would be wrong.
 */
function keepIfSamePlace<T>(place: string | null) {
  return (previous: T | undefined, previousQuery: { queryKey: readonly unknown[] } | undefined): T | undefined =>
    previousQuery !== undefined && place !== null && previousQuery.queryKey[2] === place ? previous : undefined;
}

export function useForecast(
  location: GeoLocation | null,
  { days }: { days: ForecastDays },
): UseQueryResult<ForecastBundle, WeatherServiceError> {
  const queryKey = weatherKeys.forecast(location, days);
  return useQuery<ForecastBundle, WeatherServiceError, ForecastBundle, typeof queryKey>({
    queryKey,
    queryFn: location === null ? skipToken : ({ signal }) => getForecast({ location: rounded(location), days, signal }),
    staleTime: STALE_TIME.forecast,
    retry: retryTransient,
    placeholderData: keepIfSamePlace<ForecastBundle>(queryKey[2]),
  });
}

export function useAirQuality(location: GeoLocation | null): UseQueryResult<AirQualityBundle, WeatherServiceError> {
  return useQuery<AirQualityBundle, WeatherServiceError>({
    queryKey: weatherKeys.airQuality(location),
    queryFn: location === null ? skipToken : ({ signal }) => fetchAirQuality(rounded(location), signal),
    staleTime: STALE_TIME.airQuality,
    retry: retryTransient,
  });
}

/**
 * Daily observed history for an inclusive local date range. The end date is clamped to
 * `latestArchiveDate(location.timezone)`; the bundle's `startDate`/`endDate` are the dates actually
 * returned. A range entirely newer than the archive fails with kind "not-found".
 */
export function useHistory(
  location: GeoLocation | null,
  { startDate, endDate }: { startDate: string; endDate: string },
): UseQueryResult<HistoryBundle, WeatherServiceError> {
  const queryKey = weatherKeys.history(location, startDate, endDate);
  return useQuery<HistoryBundle, WeatherServiceError, HistoryBundle, typeof queryKey>({
    queryKey,
    queryFn:
      location === null ? skipToken : ({ signal }) => fetchHistory({ location: rounded(location), startDate, endDate, signal }),
    staleTime: STALE_TIME.history,
    retry: retryTransient,
    placeholderData: keepIfSamePlace<HistoryBundle>(queryKey[2]),
  });
}

/** Disabled below MIN_SEARCH_LENGTH characters. Previous results stay up while the next query loads. */
export function useLocationSearch(query: string): UseQueryResult<GeoLocation[], WeatherServiceError> {
  const enabled = normalizeQuery(query).length >= MIN_SEARCH_LENGTH;
  return useQuery<GeoLocation[], WeatherServiceError>({
    queryKey: weatherKeys.locationSearch(query),
    queryFn: enabled ? ({ signal }) => searchPlaces(query, { signal }) : skipToken,
    staleTime: STALE_TIME.geocoding,
    retry: retryTransient,
    placeholderData: (previous) => (enabled ? previous : undefined),
  });
}

/** Radar frame list; refreshed every 5 minutes while a component uses it. */
export function useRadarFrames(): UseQueryResult<RadarBundle, WeatherServiceError> {
  return useQuery<RadarBundle, WeatherServiceError>({
    queryKey: weatherKeys.radar(),
    queryFn: ({ signal }) => fetchRadarFrames(signal),
    staleTime: STALE_TIME.radar,
    refetchInterval: STALE_TIME.radar,
    retry: retryTransient,
  });
}

/**
 * Up to 40 points sampled on a grid inside `bounds`, one multi-coordinate request. Previous samples
 * stay visible while panning: each sample carries its own coordinates, so they are never mislabelled.
 */
export function useMapGrid(bounds: MapBounds | null, enabled: boolean): UseQueryResult<GridBundle, WeatherServiceError> {
  return useQuery<GridBundle, WeatherServiceError>({
    queryKey: weatherKeys.grid(bounds),
    queryFn: bounds === null || !enabled ? skipToken : ({ signal }) => fetchGrid(roundedBounds(bounds), { signal }),
    staleTime: STALE_TIME.grid,
    retry: retryTransient,
    placeholderData: (previous) => previous,
  });
}

function roundedBounds(bounds: MapBounds): MapBounds {
  return {
    north: roundCoordinate(bounds.north),
    south: roundCoordinate(bounds.south),
    east: roundCoordinate(bounds.east),
    west: roundCoordinate(bounds.west),
  };
}
