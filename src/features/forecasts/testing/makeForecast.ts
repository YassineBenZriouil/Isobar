/** Test data builders for forecast bundles. Test-only; not exported from the feature index. */
import type {
  AirQualityBundle,
  CurrentConditions,
  DailyPoint,
  ForecastBundle,
  HourlyPoint,
  Provenance,
  WeatherCondition,
} from "@/services/weather/models";

export const HOUR = 3_600_000;
/** 2026-12-01 10:00 UTC (also 10:00 in Europe/London in December). */
export const BASE_TIME = Date.UTC(2026, 11, 1, 10, 0);
export const TIMEZONE = "Europe/London";

export const condition = (overrides: Partial<WeatherCondition> = {}): WeatherCondition => ({
  family: "cloudy",
  description: "Overcast",
  code: 3,
  isDay: true,
  ...overrides,
});

export const provenance = (overrides: Partial<Provenance> = {}): Provenance => ({
  provider: "open-meteo",
  product: "Open-Meteo Forecast API",
  fetchedAt: BASE_TIME + 15 * 60_000,
  attribution: "Weather data by Open-Meteo.com",
  attributionUrl: "https://open-meteo.com/",
  ...overrides,
});

export function emptyHour(time: number): HourlyPoint {
  return {
    time,
    temperature: null,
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
    condition: condition({ family: "unknown", description: "Unknown", code: null }),
  };
}

export function hour(index: number, overrides: Partial<HourlyPoint> = {}): HourlyPoint {
  const time = BASE_TIME + index * HOUR;
  return {
    time,
    temperature: 8 + Math.sin(index / 4) * 3,
    apparentTemperature: 6 + Math.sin(index / 4) * 3,
    precipitationProbability: 10,
    precipitation: 0,
    windSpeed: 12,
    windGusts: 20,
    windDirection: 225,
    humidity: 80,
    cloudCover: 90,
    uvIndex: 1,
    visibility: 20_000,
    condition: condition(),
    ...overrides,
  };
}

export function hours(count: number, overrides: (index: number) => Partial<HourlyPoint> = () => ({})): HourlyPoint[] {
  return Array.from({ length: count }, (_, index) => hour(index, overrides(index)));
}

export function day(index: number, overrides: Partial<DailyPoint> = {}): DailyPoint {
  const time = Date.UTC(2026, 11, 1 + index);
  const date = new Date(time).toISOString().slice(0, 10);
  return {
    date,
    time,
    temperatureMax: 11 + (index % 3),
    temperatureMin: 4 + (index % 2),
    apparentTemperatureMax: 9 + (index % 3),
    apparentTemperatureMin: 1 + (index % 2),
    precipitationProbabilityMax: 30 + index,
    precipitationSum: 1.2,
    windSpeedMax: 25,
    windGustsMax: 45,
    windDirectionDominant: 240,
    uvIndexMax: 1,
    sunrise: time + 7 * HOUR + 45 * 60_000,
    sunset: time + 15 * HOUR + 55 * 60_000,
    daylightDuration: 8 * 3600 + 10 * 60,
    condition: condition(),
    ...overrides,
  };
}

export function current(overrides: Partial<CurrentConditions> = {}): CurrentConditions {
  return {
    time: BASE_TIME + 15 * 60_000,
    temperature: 9.4,
    apparentTemperature: 7.1,
    humidity: 81,
    pressure: 1012,
    visibility: 24_000,
    windSpeed: 14,
    windDirection: 230,
    windGusts: 31,
    cloudCover: 88,
    uvIndex: 1,
    precipitation: 0,
    condition: condition(),
    ...overrides,
  };
}

export function makeForecast(overrides: Partial<ForecastBundle> = {}): ForecastBundle {
  return {
    latitude: 51.51,
    longitude: -0.13,
    timezone: TIMEZONE,
    utcOffsetSeconds: 0,
    current: current(),
    hourly: hours(48),
    daily: Array.from({ length: 7 }, (_, index) => day(index)),
    provenance: provenance(),
    isFallback: false,
    unsupported: [],
    ...overrides,
  };
}

export function makeAirQuality(overrides: Partial<AirQualityBundle> = {}): AirQualityBundle {
  return {
    time: BASE_TIME,
    timezone: TIMEZONE,
    european: { standard: "european", value: 18, category: "Good", scaleMax: 100 },
    us: { standard: "us", value: 30, category: "Good", scaleMax: 500 },
    pollutants: {
      pm2_5: 6,
      pm10: 12,
      carbon_monoxide: 180,
      nitrogen_dioxide: 20,
      ozone: 40,
      sulphur_dioxide: 2,
    },
    pollen: null,
    uvIndex: 1,
    hourly: [],
    provenance: provenance({ product: "Open-Meteo Air Quality API" }),
    ...overrides,
  };
}
