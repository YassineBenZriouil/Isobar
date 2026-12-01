import type { ConditionFamily, WeatherCondition } from "@/services/weather/models";

/**
 * WMO weather interpretation codes (WW) as used by Open-Meteo, from the
 * "WMO Weather interpretation codes" table at https://open-meteo.com/en/docs.
 */
const WMO_CODES: Readonly<Record<number, { family: ConditionFamily; description: string }>> = {
  0: { family: "clear", description: "Clear sky" },
  1: { family: "clear", description: "Mainly clear" },
  2: { family: "partly-cloudy", description: "Partly cloudy" },
  3: { family: "cloudy", description: "Overcast" },
  45: { family: "fog", description: "Fog" },
  48: { family: "fog", description: "Depositing rime fog" },
  51: { family: "drizzle", description: "Light drizzle" },
  53: { family: "drizzle", description: "Moderate drizzle" },
  55: { family: "drizzle", description: "Dense drizzle" },
  56: { family: "freezing-rain", description: "Light freezing drizzle" },
  57: { family: "freezing-rain", description: "Dense freezing drizzle" },
  61: { family: "rain", description: "Slight rain" },
  63: { family: "rain", description: "Moderate rain" },
  65: { family: "rain", description: "Heavy rain" },
  66: { family: "freezing-rain", description: "Light freezing rain" },
  67: { family: "freezing-rain", description: "Heavy freezing rain" },
  71: { family: "snow", description: "Slight snowfall" },
  73: { family: "snow", description: "Moderate snowfall" },
  75: { family: "snow", description: "Heavy snowfall" },
  77: { family: "snow", description: "Snow grains" },
  80: { family: "showers", description: "Slight rain showers" },
  81: { family: "showers", description: "Moderate rain showers" },
  82: { family: "showers", description: "Violent rain showers" },
  85: { family: "snow-showers", description: "Slight snow showers" },
  86: { family: "snow-showers", description: "Heavy snow showers" },
  95: { family: "thunderstorm", description: "Thunderstorm" },
  96: { family: "thunderstorm", description: "Thunderstorm with slight hail" },
  99: { family: "thunderstorm", description: "Thunderstorm with heavy hail" },
};

/** Map a WMO code (possibly missing) to a condition. Unknown or null codes become family "unknown". */
export function conditionFromWmo(code: number | null, isDay: boolean): WeatherCondition {
  const entry = code === null ? undefined : WMO_CODES[code];
  return {
    family: entry?.family ?? "unknown",
    description: entry?.description ?? "Not available",
    code,
    isDay,
  };
}
