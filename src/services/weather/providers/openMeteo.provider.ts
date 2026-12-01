import { z } from "zod";
import { buildUrl, fetchJson } from "@/services/http";
import {
  WeatherServiceError,
  type DailyPoint,
  type ForecastBundle,
  type GeoLocation,
  type GridBundle,
  type GridSample,
  type HistoryBundle,
  type HourlyPoint,
  type MapBounds,
  type Provenance,
} from "@/services/weather/models";
import { conditionFromWmo } from "@/services/weather/normalization/wmo";
import {
  addDays,
  isIsoDate,
  localDateFromEpoch,
  nullableSecondsToMs,
  secondsToMs,
  todayIn,
} from "@/services/weather/normalization/time";
import type { ForecastProvider, ForecastRequest } from "@/services/weather/weatherProvider.interface";

/** Licence CC BY 4.0: "You must include a link next to any location Open-Meteo data are displayed". */
export const OPEN_METEO_ATTRIBUTION = "Weather data by Open-Meteo.com";
export const OPEN_METEO_ATTRIBUTION_URL = "https://open-meteo.com/";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";

/** Hourly points requested; `forecast_hours` counts from the current hour. */
export const FORECAST_HOURS = 48;
/** Open-Meteo rejects `forecast_days` above 16. */
export const MAX_FORECAST_DAYS = 16;

/**
 * Days between today (at the location) and the newest archive day with complete daily values.
 * Open-Meteo documents ERA5 as "daily with 5 days delay"; measured on 2026-12-01 the newest ERA5
 * hour was 2026-11-25T23:00Z and the daily max/min for 11-25 were still null (11-24 complete),
 * so 7 days is the lag that yields complete days for every timezone.
 */
export const ARCHIVE_LAG_DAYS = 7;
/** ERA5 starts in 1940. */
export const ARCHIVE_FIRST_DATE = "1940-01-01";

/** Newest local date `useHistory` can return complete data for. */
export function latestArchiveDate(timezone: string | null, now: number = Date.now()): string {
  return addDays(todayIn(timezone, now), -ARCHIVE_LAG_DAYS);
}

export function openMeteoProvenance(product: string, fetchedAt: number = Date.now()): Provenance {
  return {
    provider: "open-meteo",
    product,
    fetchedAt,
    attribution: OPEN_METEO_ATTRIBUTION,
    attributionUrl: OPEN_METEO_ATTRIBUTION_URL,
  };
}

/** Open-Meteo returns `null` for missing steps inside arrays. */
export const nullableNumber = z.number().nullable();
export const series = z.array(nullableNumber);

/** Index into a series without ever producing `undefined`: a short array means missing data. */
export function at(values: ReadonlyArray<number | null>, index: number): number | null {
  return values[index] ?? null;
}

const CURRENT_VARS = [
  "temperature_2m",
  "relative_humidity_2m",
  "apparent_temperature",
  "is_day",
  "precipitation",
  "weather_code",
  "cloud_cover",
  "pressure_msl",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "visibility",
  "uv_index",
] as const;

const HOURLY_VARS = [
  "temperature_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "weather_code",
  "wind_speed_10m",
  "wind_gusts_10m",
  "wind_direction_10m",
  "relative_humidity_2m",
  "cloud_cover",
  "uv_index",
  "visibility",
  "is_day",
] as const;

const DAILY_VARS = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "apparent_temperature_max",
  "apparent_temperature_min",
  "precipitation_probability_max",
  "precipitation_sum",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "wind_direction_10m_dominant",
  "uv_index_max",
  "sunrise",
  "sunset",
  "daylight_duration",
] as const;

const forecastSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  utc_offset_seconds: z.number(),
  current: z.object({
    time: z.number(),
    temperature_2m: nullableNumber,
    relative_humidity_2m: nullableNumber,
    apparent_temperature: nullableNumber,
    is_day: nullableNumber,
    precipitation: nullableNumber,
    weather_code: nullableNumber,
    cloud_cover: nullableNumber,
    pressure_msl: nullableNumber,
    wind_speed_10m: nullableNumber,
    wind_direction_10m: nullableNumber,
    wind_gusts_10m: nullableNumber,
    visibility: nullableNumber,
    uv_index: nullableNumber,
  }),
  hourly: z.object({
    time: z.array(z.number()),
    temperature_2m: series,
    apparent_temperature: series,
    precipitation_probability: series,
    precipitation: series,
    weather_code: series,
    wind_speed_10m: series,
    wind_gusts_10m: series,
    wind_direction_10m: series,
    relative_humidity_2m: series,
    cloud_cover: series,
    uv_index: series,
    visibility: series,
    is_day: series,
  }),
  daily: z.object({
    time: z.array(z.number()),
    weather_code: series,
    temperature_2m_max: series,
    temperature_2m_min: series,
    apparent_temperature_max: series,
    apparent_temperature_min: series,
    precipitation_probability_max: series,
    precipitation_sum: series,
    wind_speed_10m_max: series,
    wind_gusts_10m_max: series,
    wind_direction_10m_dominant: series,
    uv_index_max: series,
    sunrise: series,
    sunset: series,
    daylight_duration: series,
  }),
});

export type OpenMeteoForecastResponse = z.infer<typeof forecastSchema>;

/** `is_day` is 1/0; when missing, assume day so icons do not flip to night on a gap. */
function isDayFlag(value: number | null): boolean {
  return value !== 0;
}

export function normalizeForecast(raw: OpenMeteoForecastResponse, fetchedAt: number = Date.now()): ForecastBundle {
  const { current, hourly, daily } = raw;

  const hourlyPoints: HourlyPoint[] = hourly.time.map((time, i) => ({
    time: secondsToMs(time),
    temperature: at(hourly.temperature_2m, i),
    apparentTemperature: at(hourly.apparent_temperature, i),
    precipitationProbability: at(hourly.precipitation_probability, i),
    precipitation: at(hourly.precipitation, i),
    windSpeed: at(hourly.wind_speed_10m, i),
    windGusts: at(hourly.wind_gusts_10m, i),
    windDirection: at(hourly.wind_direction_10m, i),
    humidity: at(hourly.relative_humidity_2m, i),
    cloudCover: at(hourly.cloud_cover, i),
    uvIndex: at(hourly.uv_index, i),
    visibility: at(hourly.visibility, i),
    condition: conditionFromWmo(at(hourly.weather_code, i), isDayFlag(at(hourly.is_day, i))),
  }));

  const dailyPoints: DailyPoint[] = daily.time.map((time, i) => ({
    date: localDateFromEpoch(time, raw.utc_offset_seconds),
    time: secondsToMs(time),
    temperatureMax: at(daily.temperature_2m_max, i),
    temperatureMin: at(daily.temperature_2m_min, i),
    apparentTemperatureMax: at(daily.apparent_temperature_max, i),
    apparentTemperatureMin: at(daily.apparent_temperature_min, i),
    precipitationProbabilityMax: at(daily.precipitation_probability_max, i),
    precipitationSum: at(daily.precipitation_sum, i),
    windSpeedMax: at(daily.wind_speed_10m_max, i),
    windGustsMax: at(daily.wind_gusts_10m_max, i),
    windDirectionDominant: at(daily.wind_direction_10m_dominant, i),
    uvIndexMax: at(daily.uv_index_max, i),
    sunrise: nullableSecondsToMs(at(daily.sunrise, i)),
    sunset: nullableSecondsToMs(at(daily.sunset, i)),
    daylightDuration: at(daily.daylight_duration, i),
    condition: conditionFromWmo(at(daily.weather_code, i), true),
  }));

  return {
    latitude: raw.latitude,
    longitude: raw.longitude,
    timezone: raw.timezone,
    utcOffsetSeconds: raw.utc_offset_seconds,
    current: {
      time: secondsToMs(current.time),
      temperature: current.temperature_2m,
      apparentTemperature: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      pressure: current.pressure_msl,
      visibility: current.visibility,
      windSpeed: current.wind_speed_10m,
      windDirection: current.wind_direction_10m,
      windGusts: current.wind_gusts_10m,
      cloudCover: current.cloud_cover,
      uvIndex: current.uv_index,
      precipitation: current.precipitation,
      condition: conditionFromWmo(current.weather_code, isDayFlag(current.is_day)),
    },
    hourly: hourlyPoints,
    daily: dailyPoints,
    provenance: openMeteoProvenance("Open-Meteo Forecast API", fetchedAt),
    isFallback: false,
    unsupported: [],
  };
}

/** Canonical units are Open-Meteo's defaults; they are still requested explicitly. */
const UNIT_PARAMS = {
  temperature_unit: "celsius",
  wind_speed_unit: "kmh",
  precipitation_unit: "mm",
  timeformat: "unixtime",
} as const;

export const openMeteoForecastProvider: ForecastProvider = {
  id: "open-meteo",
  async getForecast({ location, days, signal }: ForecastRequest): Promise<ForecastBundle> {
    const url = buildUrl(FORECAST_URL, {
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: "auto",
      current: CURRENT_VARS,
      hourly: HOURLY_VARS,
      daily: DAILY_VARS,
      forecast_hours: FORECAST_HOURS,
      forecast_days: Math.min(days, MAX_FORECAST_DAYS),
      ...UNIT_PARAMS,
    });
    const raw = await fetchJson(url, forecastSchema, "open-meteo", { signal });
    return normalizeForecast(raw);
  },
};

// ---------------------------------------------------------------------------------------------
// Historical weather (ERA5 reanalysis)

const archiveSchema = z.object({
  timezone: z.string(),
  utc_offset_seconds: z.number(),
  daily: z.object({
    time: z.array(z.number()),
    weather_code: series,
    temperature_2m_max: series,
    temperature_2m_min: series,
    temperature_2m_mean: series,
    precipitation_sum: series,
    wind_speed_10m_max: series,
    wind_gusts_10m_max: series,
  }),
});

export type OpenMeteoArchiveResponse = z.infer<typeof archiveSchema>;

export function normalizeHistory(
  raw: OpenMeteoArchiveResponse,
  range: { startDate: string; endDate: string },
  fetchedAt: number = Date.now(),
): HistoryBundle {
  const { daily } = raw;
  return {
    timezone: raw.timezone,
    startDate: range.startDate,
    endDate: range.endDate,
    days: daily.time.map((time, i) => ({
      date: localDateFromEpoch(time, raw.utc_offset_seconds),
      time: secondsToMs(time),
      temperatureMax: at(daily.temperature_2m_max, i),
      temperatureMin: at(daily.temperature_2m_min, i),
      temperatureMean: at(daily.temperature_2m_mean, i),
      precipitationSum: at(daily.precipitation_sum, i),
      windSpeedMax: at(daily.wind_speed_10m_max, i),
      windGustsMax: at(daily.wind_gusts_10m_max, i),
      condition: conditionFromWmo(at(daily.weather_code, i), true),
    })),
    kind: "observed",
    provenance: openMeteoProvenance("Open-Meteo Historical Weather API (ERA5 reanalysis)", fetchedAt),
  };
}

/**
 * Clamp a requested local date range to what the archive has complete data for.
 * Throws "not-found" when nothing of the range is available yet (or the dates are malformed).
 */
export function clampHistoryRange(
  startDate: string,
  endDate: string,
  timezone: string | null,
  now: number = Date.now(),
): { startDate: string; endDate: string } {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    throw new WeatherServiceError("not-found", "open-meteo", `Invalid history range ${startDate}..${endDate}`);
  }
  const latest = latestArchiveDate(timezone, now);
  const start = startDate < ARCHIVE_FIRST_DATE ? ARCHIVE_FIRST_DATE : startDate;
  const end = endDate > latest ? latest : endDate;
  if (start > end) {
    throw new WeatherServiceError(
      "not-found",
      "open-meteo",
      `No archive data for ${startDate}..${endDate}; the newest available day is ${latest}`,
    );
  }
  return { startDate: start, endDate: end };
}

export async function fetchHistory(request: {
  location: GeoLocation;
  startDate: string;
  endDate: string;
  signal?: AbortSignal;
}): Promise<HistoryBundle> {
  const range = clampHistoryRange(request.startDate, request.endDate, request.location.timezone);
  const url = buildUrl(ARCHIVE_URL, {
    latitude: request.location.latitude,
    longitude: request.location.longitude,
    start_date: range.startDate,
    end_date: range.endDate,
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "temperature_2m_mean",
      "precipitation_sum",
      "wind_speed_10m_max",
      "wind_gusts_10m_max",
    ],
    // Pure ERA5: the default "best match" blends in ECMWF IFS, which includes forecast hours for today.
    models: "era5",
    timezone: "auto",
    ...UNIT_PARAMS,
  });
  const raw = await fetchJson(url, archiveSchema, "open-meteo", { signal: request.signal });
  return normalizeHistory(raw, range);
}

// ---------------------------------------------------------------------------------------------
// Map grid (multi-coordinate request)

/** Upper bound of sampled points per grid request (one request, comma-separated coordinates). */
export const MAX_GRID_POINTS = 40;

const gridItemSchema = z.object({
  current: z.object({
    time: z.number(),
    temperature_2m: nullableNumber,
    wind_speed_10m: nullableNumber,
    wind_direction_10m: nullableNumber,
    cloud_cover: nullableNumber,
    precipitation: nullableNumber,
  }),
});
/** A single coordinate answers with an object, several with an array (in request order). */
const gridSchema = z.union([z.array(gridItemSchema), gridItemSchema.transform((item) => [item])]);

export type OpenMeteoGridResponse = z.infer<typeof gridSchema>;

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function wrapLongitude(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/**
 * Cell-centre sample points covering `bounds`, at most `maxPoints`, with the column/row split
 * following the box's aspect ratio (longitude span scaled by cos(latitude)). Handles boxes that
 * cross the antimeridian (west > east). Coordinates are rounded to 2 decimals.
 */
export function gridPoints(bounds: MapBounds, maxPoints: number = MAX_GRID_POINTS): Array<{ latitude: number; longitude: number }> {
  const south = Math.max(-90, Math.min(bounds.south, bounds.north));
  const north = Math.min(90, Math.max(bounds.south, bounds.north));
  const lonSpan = bounds.east >= bounds.west ? bounds.east - bounds.west : bounds.east + 360 - bounds.west;
  const latSpan = north - south;
  if (maxPoints < 1 || latSpan <= 0 || lonSpan <= 0) return [];

  const midLat = ((north + south) / 2) * (Math.PI / 180);
  const aspect = (Math.min(lonSpan, 360) * Math.max(Math.cos(midLat), 0.1)) / latSpan;
  const cols = Math.max(1, Math.min(maxPoints, Math.round(Math.sqrt(maxPoints * aspect))));
  const rows = Math.max(1, Math.floor(maxPoints / cols));

  const points: Array<{ latitude: number; longitude: number }> = [];
  for (let r = 0; r < rows; r++) {
    const latitude = roundTo(north - ((r + 0.5) * latSpan) / rows, 2);
    for (let c = 0; c < cols; c++) {
      const longitude = roundTo(wrapLongitude(bounds.west + ((c + 0.5) * Math.min(lonSpan, 360)) / cols), 2);
      points.push({ latitude, longitude });
    }
  }
  return points;
}

export function normalizeGrid(
  raw: OpenMeteoGridResponse,
  points: ReadonlyArray<{ latitude: number; longitude: number }>,
  fetchedAt: number = Date.now(),
): GridBundle {
  if (raw.length !== points.length) {
    throw new WeatherServiceError(
      "invalid-response",
      "open-meteo",
      `Grid response has ${raw.length} locations, expected ${points.length}`,
    );
  }
  const samples: GridSample[] = points.map((point, i) => {
    const current = raw[i]?.current;
    return {
      latitude: point.latitude,
      longitude: point.longitude,
      temperature: current?.temperature_2m ?? null,
      windSpeed: current?.wind_speed_10m ?? null,
      windDirection: current?.wind_direction_10m ?? null,
      cloudCover: current?.cloud_cover ?? null,
      precipitation: current?.precipitation ?? null,
    };
  });
  const times = raw.map((item) => item.current.time);
  return {
    time: secondsToMs(times.length > 0 ? Math.max(...times) : Math.floor(fetchedAt / 1000)),
    samples,
    provenance: openMeteoProvenance("Open-Meteo Forecast API (current, sampled grid)", fetchedAt),
  };
}

export async function fetchGrid(
  bounds: MapBounds,
  options: { signal?: AbortSignal; maxPoints?: number } = {},
): Promise<GridBundle> {
  const points = gridPoints(bounds, options.maxPoints);
  if (points.length === 0) {
    throw new WeatherServiceError("not-found", "open-meteo", "Map bounds are empty");
  }
  const url = buildUrl(FORECAST_URL, {
    latitude: points.map((p) => p.latitude),
    longitude: points.map((p) => p.longitude),
    current: ["temperature_2m", "wind_speed_10m", "wind_direction_10m", "cloud_cover", "precipitation"],
    timezone: "GMT",
    ...UNIT_PARAMS,
  });
  const raw = await fetchJson(url, gridSchema, "open-meteo", { signal: options.signal });
  return normalizeGrid(raw, points);
}
