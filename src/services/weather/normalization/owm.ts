import type { ConditionFamily, WeatherCondition } from "@/services/weather/models";

/**
 * OpenWeatherMap condition ids (https://openweathermap.org/weather-conditions) → family.
 * Groups: 2xx thunderstorm, 3xx drizzle, 5xx rain, 6xx snow, 7xx atmosphere, 800 clear, 80x clouds.
 */
export function owmFamily(id: number): ConditionFamily {
  if (id >= 200 && id < 300) return "thunderstorm";
  if (id >= 300 && id < 400) return "drizzle";
  if (id === 511) return "freezing-rain";
  if (id >= 520 && id < 600) return "showers";
  if (id >= 500 && id < 600) return "rain";
  // 611–613: sleet (ice pellets); 615/616: rain and snow; 620–622: shower snow.
  if (id >= 611 && id <= 613) return "freezing-rain";
  if (id >= 620 && id < 700) return "snow-showers";
  if (id >= 600 && id < 700) return "snow";
  // 771 squalls and 781 tornado are not visibility phenomena; no family fits them honestly.
  if (id === 771 || id === 781) return "unknown";
  if (id >= 700 && id < 800) return "fog";
  if (id === 800) return "clear";
  if (id === 801 || id === 802) return "partly-cloudy";
  if (id === 803 || id === 804) return "cloudy";
  return "unknown";
}

/** OWM descriptions are lower case ("moderate rain"); the app shows sentence case. */
export function sentenceCase(text: string): string {
  const trimmed = text.trim();
  return trimmed.length === 0 ? "Not available" : trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/** `icon` ends in "d" or "n" (e.g. "10d"); that is OWM's day/night flag. */
export function conditionFromOwm(id: number | null, description: string | null, icon: string | null): WeatherCondition {
  return {
    family: id === null ? "unknown" : owmFamily(id),
    description: description === null ? "Not available" : sentenceCase(description),
    code: id,
    isDay: icon === null ? true : !icon.endsWith("n"),
  };
}
