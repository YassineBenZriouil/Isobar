import type { ForecastBundle, GeoLocation, ProviderId } from "@/services/weather/models";

/** Forecast lengths the UI offers (preference `forecastDays`). */
export type ForecastDays = 7 | 14;

export interface ForecastRequest {
  location: GeoLocation;
  days: ForecastDays;
  signal?: AbortSignal;
}

/**
 * A source of `ForecastBundle`s. Two implementations: Open-Meteo (primary, full forecast)
 * and OpenWeatherMap (fallback, current conditions only). The registry chooses between them.
 */
export interface ForecastProvider {
  readonly id: ProviderId;
  getForecast(request: ForecastRequest): Promise<ForecastBundle>;
}
