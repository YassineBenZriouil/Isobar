import { z } from "zod";
import { buildUrl, fetchJson } from "@/services/http";
import type { ForecastBundle, GeoLocation } from "@/services/weather/models";
import { conditionFromOwm } from "@/services/weather/normalization/owm";
import { offsetTimezone } from "@/services/weather/normalization/time";
import type { ForecastProvider, ForecastRequest } from "@/services/weather/weatherProvider.interface";

const CURRENT_URL = "https://api.openweathermap.org/data/2.5/weather";

/** OpenWeather's licence (ODbL / CC BY-SA) requires visible attribution to OpenWeather. */
export const OPENWEATHERMAP_ATTRIBUTION = "Weather data provided by OpenWeather";
export const OPENWEATHERMAP_ATTRIBUTION_URL = "https://openweathermap.org/";

const optionalNumber = z.number().nullable().optional();

/** Shape from https://openweathermap.org/current (units=metric: °C, m/s). Absent fields are optional. */
const currentSchema = z.object({
  coord: z.object({ lat: z.number(), lon: z.number() }),
  weather: z.array(z.object({ id: z.number(), description: z.string(), icon: z.string() })),
  main: z.object({
    temp: optionalNumber,
    feels_like: optionalNumber,
    pressure: optionalNumber,
    humidity: optionalNumber,
  }),
  visibility: optionalNumber,
  wind: z.object({ speed: optionalNumber, deg: optionalNumber, gust: optionalNumber }).optional(),
  clouds: z.object({ all: optionalNumber }).optional(),
  rain: z.object({ "1h": optionalNumber }).optional(),
  snow: z.object({ "1h": optionalNumber }).optional(),
  dt: z.number(),
  /** Offset from UTC in seconds (no IANA zone). */
  timezone: z.number(),
});

export type OpenWeatherMapCurrentResponse = z.infer<typeof currentSchema>;

/**
 * What the current-weather endpoint cannot supply. Hourly and daily arrays are always empty for
 * this provider; the keys listed are the ones that exist only on those series, plus `uvIndex`
 * (absent from /data/2.5/weather). Keys shared with CurrentConditions are not listed because the
 * current values are supplied.
 */
export const OPENWEATHERMAP_UNSUPPORTED = [
  "uvIndex",
  "precipitationProbability",
  "temperatureMax",
  "temperatureMin",
  "apparentTemperatureMax",
  "apparentTemperatureMin",
  "precipitationProbabilityMax",
  "precipitationSum",
  "windSpeedMax",
  "windGustsMax",
  "windDirectionDominant",
  "uvIndexMax",
  "sunrise",
  "sunset",
  "daylightDuration",
] as const satisfies ForecastBundle["unsupported"];

function msToKmh(value: number | null | undefined): number | null {
  return value === null || value === undefined ? null : value * 3.6;
}

/**
 * OWM documents that `rain`/`snow` are only present when that precipitation happened, so their
 * absence is a reported zero, not missing data.
 */
function precipitation(raw: OpenWeatherMapCurrentResponse): number | null {
  const rain = raw.rain?.["1h"];
  const snow = raw.snow?.["1h"];
  if (rain === null || snow === null) return null;
  return (rain ?? 0) + (snow ?? 0);
}

export function normalizeOpenWeatherMap(
  raw: OpenWeatherMapCurrentResponse,
  location: GeoLocation,
  fetchedAt: number = Date.now(),
): ForecastBundle {
  const weather = raw.weather[0];
  return {
    latitude: raw.coord.lat,
    longitude: raw.coord.lon,
    // OWM only gives an offset; prefer the place's IANA zone so DST-aware formatting still works.
    timezone: location.timezone ?? offsetTimezone(raw.timezone),
    utcOffsetSeconds: raw.timezone,
    current: {
      time: raw.dt * 1000,
      temperature: raw.main.temp ?? null,
      apparentTemperature: raw.main.feels_like ?? null,
      humidity: raw.main.humidity ?? null,
      pressure: raw.main.pressure ?? null,
      visibility: raw.visibility ?? null,
      windSpeed: msToKmh(raw.wind?.speed),
      windDirection: raw.wind?.deg ?? null,
      windGusts: msToKmh(raw.wind?.gust),
      cloudCover: raw.clouds?.all ?? null,
      uvIndex: null,
      precipitation: precipitation(raw),
      condition: conditionFromOwm(weather?.id ?? null, weather?.description ?? null, weather?.icon ?? null),
    },
    hourly: [],
    daily: [],
    provenance: {
      provider: "openweathermap",
      product: "OpenWeatherMap Current Weather API",
      fetchedAt,
      attribution: OPENWEATHERMAP_ATTRIBUTION,
      attributionUrl: OPENWEATHERMAP_ATTRIBUTION_URL,
    },
    isFallback: true,
    unsupported: OPENWEATHERMAP_UNSUPPORTED,
  };
}

export function createOpenWeatherMapProvider(apiKey: string): ForecastProvider {
  return {
    id: "openweathermap",
    async getForecast({ location, signal }: ForecastRequest): Promise<ForecastBundle> {
      const url = buildUrl(CURRENT_URL, {
        lat: location.latitude,
        lon: location.longitude,
        units: "metric",
        appid: apiKey,
      });
      const raw = await fetchJson(url, currentSchema, "openweathermap", { signal });
      return normalizeOpenWeatherMap(raw, location);
    },
  };
}
