/**
 * Rule-based insights. Each rule is a pure function of normalised provider data that returns
 * one `Insight` or `null`. Rules never invent data: a rule with nothing to go on returns null.
 * Copy is concrete (times, numbers, units), short, plain British English, and hedged
 * ("likely", "expected", "about"), never certain.
 */
import { formatPercent, formatPrecipitation, formatTemperature, formatTime, formatWind } from "@/lib/format";
import { aqiCategory } from "@/services/weather/hooks";
import type { AirQualityBundle, ForecastBundle, HourlyPoint } from "@/services/weather/models";
import type { Preferences } from "@/stores/preferences";
import { finite, localDateKey, uvCategory, UV_ELEVATED_THRESHOLD, withCurrentHour } from "@/features/forecasts";

export interface Insight {
  id: string;
  title: string;
  detail: string;
}

export interface InsightContext {
  /** Epoch ms; injected so rules stay pure and testable. */
  now: number;
  /** The location's zone; every time in the copy is local to the place. */
  timezone: string;
  preferences: Preferences;
}

const HOUR = 3_600_000;

/* ---- Rain ------------------------------------------------------------------------------ */

/** An hour counts as rainy from a 50% chance, or from 0.2 mm forecast in it. */
export const RAIN_PROBABILITY_THRESHOLD = 50;
export const RAIN_AMOUNT_THRESHOLD_MM = 0.2;
export const RAIN_LOOKAHEAD_HOURS = 12;

function isRainy(point: HourlyPoint): boolean {
  return (
    (point.precipitationProbability !== null && point.precipitationProbability >= RAIN_PROBABILITY_THRESHOLD) ||
    (point.precipitation !== null && point.precipitation >= RAIN_AMOUNT_THRESHOLD_MM)
  );
}

/** The first hour in the next `withinHours` with a ≥50% chance of rain or ≥0.2 mm. */
export function rainSoon(
  hourly: readonly HourlyPoint[],
  ctx: InsightContext,
  withinHours: number = RAIN_LOOKAHEAD_HOURS,
): Insight | null {
  const horizon = ctx.now + withinHours * HOUR;
  // Include the hour already under way: hourly starts at the current hour.
  const window = hourly.filter((point) => point.time + HOUR > ctx.now && point.time < horizon);
  const first = window.find(isRainy);
  if (!first) return null;

  const isCurrentHour = first.time <= ctx.now;
  const time = formatTime(first.time, ctx.timezone, ctx.preferences);
  const title = isCurrentHour ? "Rain likely this hour" : `Rain likely from ${time}`;

  const chance =
    first.precipitationProbability === null ? null : `${formatPercent(first.precipitationProbability)} chance`;
  // A measured 0 is real, but "about 0 mm expected" says nothing; leave the amount out then.
  const amount =
    first.precipitation !== null && first.precipitation > 0
      ? `about ${formatPrecipitation(first.precipitation, ctx.preferences)} expected`
      : null;
  let detail: string;
  if (chance !== null && amount !== null) detail = `${chance}, ${amount}.`;
  else if (chance !== null) detail = `${chance}.`;
  else if (amount !== null) detail = `${amount.charAt(0).toUpperCase()}${amount.slice(1)}.`;
  else return null;
  return { id: "rain-soon", title, detail };
}

/* ---- Warmest hour ---------------------------------------------------------------------- */

/**
 * The warmest remaining hour of today at the location. Needs at least two hours left with data.
 * The hour under way uses the current temperature, so "warmest now" always matches the headline.
 */
export function warmestHourToday(
  forecast: Pick<ForecastBundle, "current" | "hourly">,
  ctx: InsightContext,
): Insight | null {
  const today = localDateKey(ctx.now, ctx.timezone);
  const remaining = withCurrentHour(forecast.hourly, forecast.current).filter(
    (point) =>
      point.time + HOUR > ctx.now && point.temperature !== null && localDateKey(point.time, ctx.timezone) === today,
  );
  if (remaining.length < 2) return null;

  let warmest: HourlyPoint | undefined;
  for (const point of remaining) {
    if (point.temperature === null) continue;
    if (warmest?.temperature == null || point.temperature > warmest.temperature) warmest = point;
  }
  if (!warmest) return null;

  const temperature = formatTemperature(warmest.temperature, ctx.preferences);
  const feelsLike =
    warmest.apparentTemperature === null
      ? ""
      : `, feels like ${formatTemperature(warmest.apparentTemperature, ctx.preferences)}`;
  if (warmest.time <= ctx.now) {
    return {
      id: "warmest-hour",
      title: "Warmest now, cooler later today",
      detail: `${temperature} now${feelsLike}. It stays cooler for the rest of the day.`,
    };
  }
  return {
    id: "warmest-hour",
    title: `Warmest around ${formatTime(warmest.time, ctx.timezone, ctx.preferences)}`,
    detail: `Expected to reach ${temperature}${feelsLike}.`,
  };
}

/* ---- Wind ---------------------------------------------------------------------------------- */

/** Wind counts as picking up when the forecast peak beats the current speed by 15 km/h or more. */
export const WIND_INCREASE_THRESHOLD_KMH = 15;
export const WIND_LOOKAHEAD_HOURS = 12;

export function windIncreasing(
  forecast: Pick<ForecastBundle, "current" | "hourly">,
  ctx: InsightContext,
  withinHours: number = WIND_LOOKAHEAD_HOURS,
): Insight | null {
  const nowSpeed = forecast.current.windSpeed ?? forecast.hourly[0]?.windSpeed ?? null;
  if (nowSpeed === null) return null;

  const horizon = ctx.now + withinHours * HOUR;
  const ahead = forecast.hourly.filter((point) => point.time > ctx.now && point.time <= horizon);
  let peak: HourlyPoint | undefined;
  for (const point of ahead) {
    if (point.windSpeed === null) continue;
    if (peak?.windSpeed == null || point.windSpeed > peak.windSpeed) peak = point;
  }
  if (peak?.windSpeed == null) return null;
  if (peak.windSpeed - nowSpeed < WIND_INCREASE_THRESHOLD_KMH) return null;

  const gusts = finite(ahead.map((point) => point.windGusts));
  const gustText = gusts.length === 0 ? "" : `, gusts up to ${formatWind(Math.max(...gusts), ctx.preferences)}`;
  return {
    id: "wind-increasing",
    title: `Wind picking up by ${formatTime(peak.time, ctx.timezone, ctx.preferences)}`,
    detail: `From ${formatWind(nowSpeed, ctx.preferences)} now to about ${formatWind(peak.windSpeed, ctx.preferences)}${gustText}.`,
  };
}

/* ---- UV ---------------------------------------------------------------------------------------- */

/** Today's UV maximum at 6 or above (WHO "high" and up). Names the peak hour when hourly UV exists. */
export function uvElevatedToday(
  forecast: Pick<ForecastBundle, "daily" | "hourly">,
  ctx: InsightContext,
): Insight | null {
  const today = forecast.daily[0];
  const uvMax = today?.uvIndexMax ?? null;
  if (uvMax === null || Math.round(uvMax) < UV_ELEVATED_THRESHOLD) return null;
  const category = uvCategory(uvMax);
  if (category === null) return null;

  const todayKey = localDateKey(ctx.now, ctx.timezone);
  let peak: HourlyPoint | undefined;
  for (const point of forecast.hourly) {
    if (point.uvIndex === null || localDateKey(point.time, ctx.timezone) !== todayKey) continue;
    if (peak?.uvIndex == null || point.uvIndex > peak.uvIndex) peak = point;
  }
  const when =
    peak?.uvIndex != null && Math.round(peak.uvIndex) >= UV_ELEVATED_THRESHOLD
      ? ` around ${formatTime(peak.time, ctx.timezone, ctx.preferences)}`
      : "";

  return {
    id: "uv-elevated",
    title: `UV ${category.toLowerCase()} today`,
    detail: `The UV index is expected to peak at ${Math.round(uvMax)}${when}. The WHO advises sun protection from 6.`,
  };
}

/* ---- Air quality ---------------------------------------------------------------------------------- */

/** WHO 2021 air quality guidelines, 24-hour means, µg/m³. */
export const WHO_PM25_24H = 15;
export const WHO_PM10_24H = 45;
/** European AQI level from which the EEA band is "Poor" (0 Good, 1 Fair, 2 Moderate, 3 Poor). */
export const EAQI_POOR_LEVEL = 3;

export function airQualityAboveGuideline(airQuality: AirQualityBundle | null | undefined): Insight | null {
  if (!airQuality) return null;
  const pm25 = airQuality.pollutants.pm2_5;
  const pm10 = airQuality.pollutants.pm10;
  const exceeded: { reading: string; guideline: number }[] = [];
  if (pm25 !== null && pm25 > WHO_PM25_24H) {
    exceeded.push({ reading: `PM2.5 is ${Math.round(pm25)} µg/m³`, guideline: WHO_PM25_24H });
  }
  if (pm10 !== null && pm10 > WHO_PM10_24H) {
    exceeded.push({ reading: `PM10 is ${Math.round(pm10)} µg/m³`, guideline: WHO_PM10_24H });
  }

  const european = aqiCategory("european", airQuality.european.value);
  const poor = european !== null && european.level >= EAQI_POOR_LEVEL;
  if (exceeded.length === 0 && !poor) return null;

  const index =
    european !== null && airQuality.european.value !== null
      ? `The European AQI is ${Math.round(airQuality.european.value)} (${european.label.toLowerCase()}).`
      : "";
  if (exceeded.length === 0) {
    return { id: "air-quality", title: `Air quality ${european?.label.toLowerCase() ?? "poor"}`, detail: index };
  }
  const subject = exceeded.length > 1 ? "Particle levels" : pm25 !== null && pm25 > WHO_PM25_24H ? "PM2.5" : "PM10";
  return {
    id: "air-quality",
    title: `${subject} above the WHO guideline`,
    detail: [
      `${exceeded.map((item) => item.reading).join(" and ")}. ${
        exceeded.length > 1 ? "The WHO 24-hour guidelines are" : "The WHO 24-hour guideline is"
      } ${exceeded.map((item) => item.guideline).join(" and ")}.`,
      index,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/* ---- All rules -------------------------------------------------------------------------------------- */

/**
 * Every insight that applies, most time-sensitive first. Comparing today with recent days is
 * not a rule here: the forecast carries no past days, and the app never invents them.
 */
export function deriveInsights(
  forecast: ForecastBundle,
  airQuality: AirQualityBundle | null | undefined,
  ctx: InsightContext,
): Insight[] {
  const results = [
    rainSoon(forecast.hourly, ctx),
    windIncreasing(forecast, ctx),
    uvElevatedToday(forecast, ctx),
    airQualityAboveGuideline(airQuality),
    warmestHourToday(forecast, ctx),
  ];
  return results.filter((insight): insight is Insight => insight !== null);
}
