import { useSyncExternalStore } from "react";
import { z } from "zod";
import { createPersistedStore, safeJsonParse } from "@/lib/storage";
import {
  DISTANCE_UNITS,
  PRECIPITATION_UNITS,
  PRESSURE_UNITS,
  TEMPERATURE_UNITS,
  WIND_UNITS,
  type DistanceUnit,
  type PrecipitationUnit,
  type PressureUnit,
  type TemperatureUnit,
  type WindUnit,
} from "@/lib/units";

export const PREFERENCES_STORAGE_KEY = "weather.preferences";

export type TimeFormat = "auto" | "12h" | "24h";
export type ForecastDays = 7 | 14;

export interface Preferences {
  temperatureUnit: TemperatureUnit;
  windUnit: WindUnit;
  precipitationUnit: PrecipitationUnit;
  pressureUnit: PressureUnit;
  distanceUnit: DistanceUnit;
  timeFormat: TimeFormat;
  forecastDays: ForecastDays;
}

function regionOf(language: string): string | null {
  try {
    return new Intl.Locale(language).maximize().region ?? null;
  } catch {
    return null;
  }
}

/** Defaults derived from the browser language: US imperial, UK mixed, metric elsewhere. */
export function defaultPreferences(
  language: string = typeof navigator === "undefined" ? "en-GB" : navigator.language,
): Preferences {
  const base = { timeFormat: "auto", forecastDays: 7 } as const;
  switch (regionOf(language)) {
    case "US":
      return {
        ...base,
        temperatureUnit: "fahrenheit",
        windUnit: "mph",
        precipitationUnit: "inch",
        pressureUnit: "inhg",
        distanceUnit: "mi",
      };
    case "GB":
      return {
        ...base,
        temperatureUnit: "celsius",
        windUnit: "mph",
        precipitationUnit: "mm",
        pressureUnit: "hpa",
        distanceUnit: "mi",
      };
    default:
      return {
        ...base,
        temperatureUnit: "celsius",
        windUnit: "kmh",
        precipitationUnit: "mm",
        pressureUnit: "hpa",
        distanceUnit: "km",
      };
  }
}

/** Each field is validated on its own, so one bad value does not reset the others. */
const storedPreferencesSchema = z.object({
  temperatureUnit: z.enum(TEMPERATURE_UNITS).optional().catch(undefined),
  windUnit: z.enum(WIND_UNITS).optional().catch(undefined),
  precipitationUnit: z.enum(PRECIPITATION_UNITS).optional().catch(undefined),
  pressureUnit: z.enum(PRESSURE_UNITS).optional().catch(undefined),
  distanceUnit: z.enum(DISTANCE_UNITS).optional().catch(undefined),
  timeFormat: z.enum(["auto", "12h", "24h"]).optional().catch(undefined),
  forecastDays: z.union([z.literal(7), z.literal(14)]).optional().catch(undefined),
});

export function parsePreferences(raw: string | null): Preferences {
  const defaults = defaultPreferences();
  const result = storedPreferencesSchema.safeParse(safeJsonParse(raw));
  if (!result.success) return defaults;
  const stored = result.data;
  return {
    temperatureUnit: stored.temperatureUnit ?? defaults.temperatureUnit,
    windUnit: stored.windUnit ?? defaults.windUnit,
    precipitationUnit: stored.precipitationUnit ?? defaults.precipitationUnit,
    pressureUnit: stored.pressureUnit ?? defaults.pressureUnit,
    distanceUnit: stored.distanceUnit ?? defaults.distanceUnit,
    timeFormat: stored.timeFormat ?? defaults.timeFormat,
    forecastDays: stored.forecastDays ?? defaults.forecastDays,
  };
}

export const preferencesStore = createPersistedStore<Preferences>({
  key: PREFERENCES_STORAGE_KEY,
  parse: parsePreferences,
  serialize: (value) => JSON.stringify(value),
});

export function setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
  preferencesStore.update((previous) => ({ ...previous, [key]: value }));
}

export function usePreferences(): {
  preferences: Preferences;
  setPreference: typeof setPreference;
} {
  const preferences = useSyncExternalStore(
    preferencesStore.subscribe,
    preferencesStore.getSnapshot,
    preferencesStore.getSnapshot,
  );
  return { preferences, setPreference };
}
