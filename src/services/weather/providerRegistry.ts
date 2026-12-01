import { WeatherServiceError, type ForecastBundle, type WeatherErrorKind } from "@/services/weather/models";
import { openMeteoForecastProvider } from "./providers/openMeteo.provider";
import { createOpenWeatherMapProvider } from "./providers/openWeatherMap.provider";
import type { ForecastProvider, ForecastRequest } from "./weatherProvider.interface";

/** Primary failures worth retrying elsewhere. "not-found" / "invalid-response" would fail the same way. */
const FALLBACK_KINDS: ReadonlySet<WeatherErrorKind> = new Set(["network", "timeout", "rate-limit", "unavailable"]);

/**
 * The OpenWeatherMap key, or null when unset/blank. `VITE_*` values are compiled into the public
 * bundle: this is a client key, not a secret.
 */
export function openWeatherMapKey(env: { VITE_OPENWEATHERMAP_API_KEY?: string } = import.meta.env): string | null {
  const key = env.VITE_OPENWEATHERMAP_API_KEY?.trim();
  return key ? key : null;
}

export interface ForecastProviders {
  primary: ForecastProvider;
  fallback: ForecastProvider | null;
}

export function forecastProviders(apiKey: string | null = openWeatherMapKey()): ForecastProviders {
  return {
    primary: openMeteoForecastProvider,
    fallback: apiKey === null ? null : createOpenWeatherMapProvider(apiKey),
  };
}

/**
 * Forecast from Open-Meteo; on a transient failure (and only when a fallback is configured)
 * current conditions from OpenWeatherMap, marked `isFallback` with its own provenance. If the
 * fallback fails too, the primary's error is thrown (it describes the main outage). Cancellation
 * is never turned into a fallback attempt.
 */
export async function getForecast(request: ForecastRequest, providers: ForecastProviders = forecastProviders()): Promise<ForecastBundle> {
  try {
    return await providers.primary.getForecast(request);
  } catch (error) {
    const canFallBack =
      providers.fallback !== null &&
      error instanceof WeatherServiceError &&
      FALLBACK_KINDS.has(error.kind) &&
      !request.signal?.aborted;
    if (!canFallBack || providers.fallback === null) throw error;
    try {
      return await providers.fallback.getForecast(request);
    } catch (fallbackError) {
      if (request.signal?.aborted) throw fallbackError;
      throw error;
    }
  }
}
