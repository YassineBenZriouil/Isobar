import type { AqiStandard, GeoLocation, PollenId, PollutantId } from "@/services/weather/models";

/* ---- Index standard ------------------------------------------------------------------ */

/** US AQI for places in the United States, the European index everywhere else. */
export function defaultStandard(location: Pick<GeoLocation, "countryCode"> | null): AqiStandard {
  return location?.countryCode?.toUpperCase() === "US" ? "us" : "european";
}

export const STANDARD_NAMES: Record<AqiStandard, string> = {
  european: "European Air Quality Index (EEA)",
  us: "US AQI (EPA)",
};

export const STANDARD_SHORT_NAMES: Record<AqiStandard, string> = {
  european: "European AQI",
  us: "US AQI",
};

/** One sentence on how each scale reads. Bands match `normalization/aqi.ts`. */
export const STANDARD_SCALES: Record<AqiStandard, string> = {
  european:
    "Runs from 0 upwards. 0 to 20 is good, 20 to 40 fair, 40 to 60 moderate, 60 to 80 poor, 80 to 100 very poor and above 100 extremely poor.",
  us: "Runs from 0 to 500. 0 to 50 is good, 51 to 100 moderate, 101 to 150 unhealthy for sensitive groups, 151 to 200 unhealthy, 201 to 300 very unhealthy and 301 to 500 hazardous.",
};

/* ---- Pollutants and WHO 2021 guidelines ---------------------------------------------- */

export interface PollutantInfo {
  id: PollutantId;
  /** Display name with proper subscripts. */
  name: string;
  /** Spelled out for screen readers. */
  spokenName: string;
}

export const POLLUTANTS: readonly PollutantInfo[] = [
  { id: "pm2_5", name: "PM2.5", spokenName: "fine particles, PM2.5" },
  { id: "pm10", name: "PM10", spokenName: "coarse particles, PM10" },
  { id: "nitrogen_dioxide", name: "NO₂", spokenName: "nitrogen dioxide" },
  { id: "ozone", name: "O₃", spokenName: "ozone" },
  { id: "sulphur_dioxide", name: "SO₂", spokenName: "sulphur dioxide" },
  { id: "carbon_monoxide", name: "CO", spokenName: "carbon monoxide" },
];

export interface Guideline {
  /** µg/m³. */
  value: number;
  /** The averaging period the guideline is defined for. */
  averaging: "24-hour mean" | "8-hour mean";
}

/**
 * WHO global air quality guidelines (2021), short-term guideline levels, all in µg/m³:
 * WHO, "WHO global air quality guidelines: particulate matter (PM2.5 and PM10), ozone,
 * nitrogen dioxide, sulfur dioxide and carbon monoxide", 2021, Executive summary, Table 0.1.
 *
 *   PM2.5  24-hour mean     15
 *   PM10   24-hour mean     45
 *   NO₂    24-hour mean     25
 *   O₃     8-hour mean     100 (daily maximum)
 *   SO₂    24-hour mean     40
 *   CO     24-hour mean   4000 (4 mg/m³)
 *
 * Every pollutant here has a WHO short-term guideline. They are defined for averages over 8 or
 * 24 hours; the app compares the current hourly model value against them, so the comparison is
 * an indication, and the UI says which averaging period the guideline is for.
 */
export const WHO_GUIDELINES: Record<PollutantId, Guideline> = {
  pm2_5: { value: 15, averaging: "24-hour mean" },
  pm10: { value: 45, averaging: "24-hour mean" },
  nitrogen_dioxide: { value: 25, averaging: "24-hour mean" },
  ozone: { value: 100, averaging: "8-hour mean" },
  sulphur_dioxide: { value: 40, averaging: "24-hour mean" },
  carbon_monoxide: { value: 4000, averaging: "24-hour mean" },
};

export type GuidelineStatus = "above" | "at-or-below" | "unknown";

/** Compares a concentration with its WHO guideline. Missing data is "unknown", never "below". */
export function compareWithGuideline(id: PollutantId, value: number | null): GuidelineStatus {
  if (value === null || !Number.isFinite(value) || value < 0) return "unknown";
  return value > WHO_GUIDELINES[id].value ? "above" : "at-or-below";
}

/* ---- Pollen -------------------------------------------------------------------------- */

export type PollenGroup = "tree" | "grass" | "weed";

export interface PollenInfo {
  id: PollenId;
  name: string;
  group: PollenGroup;
}

export const POLLEN_TYPES: readonly PollenInfo[] = [
  { id: "alder", name: "Alder", group: "tree" },
  { id: "birch", name: "Birch", group: "tree" },
  { id: "olive", name: "Olive", group: "tree" },
  { id: "grass", name: "Grass", group: "grass" },
  { id: "mugwort", name: "Mugwort", group: "weed" },
  { id: "ragweed", name: "Ragweed", group: "weed" },
];

export type PollenLevel = "None" | "Low" | "Moderate" | "High" | "Very high";

/**
 * Lower bound (grains/m³) of Moderate, High and Very high per plant group, from the pollen
 * count scale of the National Allergy Bureau (American Academy of Allergy, Asthma &
 * Immunology, AAAAI):
 *
 *   group  Low     Moderate  High      Very high
 *   tree   1–14    15–89     90–1499   1500+
 *   grass  1–4     5–19      20–199    200+
 *   weed   1–9     10–49     50–499    500+
 *
 * The NAB scale is defined for 24-hour station counts; the app applies it to the CAMS model
 * forecast for the current hour, so the level is a guide. 0 is "None" (a real reading).
 */
export const POLLEN_THRESHOLDS: Record<PollenGroup, { moderate: number; high: number; veryHigh: number }> = {
  tree: { moderate: 15, high: 90, veryHigh: 1500 },
  grass: { moderate: 5, high: 20, veryHigh: 200 },
  weed: { moderate: 10, high: 50, veryHigh: 500 },
};

/** Level for a pollen value; `null` when the value is missing. */
export function pollenLevel(group: PollenGroup, value: number | null): PollenLevel | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  // Below 1 grain/m³ the NAB scale has no category; model values can be fractional.
  if (value < 1) return "None";
  const t = POLLEN_THRESHOLDS[group];
  if (value >= t.veryHigh) return "Very high";
  if (value >= t.high) return "High";
  if (value >= t.moderate) return "Moderate";
  return "Low";
}

/* ---- UV ------------------------------------------------------------------------------ */

export interface UvCategory {
  label: "Low" | "Moderate" | "High" | "Very high" | "Extreme";
  advice: string;
}

/**
 * WHO UV index categories and sun protection advice: WHO, "Global Solar UV Index: A Practical
 * Guide", 2002. 0–2 low, 3–5 moderate, 6–7 high, 8–10 very high, 11+ extreme. Values are
 * rounded to whole numbers first, as the index is reported.
 */
export function uvCategory(value: number | null): UvCategory | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  const uv = Math.round(value);
  if (uv <= 2) return { label: "Low", advice: "No sun protection is needed." };
  if (uv <= 5)
    return {
      label: "Moderate",
      advice: "Seek shade around midday, and wear a shirt, sunscreen and a hat.",
    };
  if (uv <= 7)
    return {
      label: "High",
      advice: "Seek shade around midday, and wear a shirt, sunscreen and a hat.",
    };
  if (uv <= 10)
    return {
      label: "Very high",
      advice: "Avoid being outside around midday. Shade, a shirt, sunscreen and a hat are essential.",
    };
  return {
    label: "Extreme",
    advice: "Avoid being outside around midday. Shade, a shirt, sunscreen and a hat are essential.",
  };
}

/** WHO's UV scale has no fixed top; 11+ is extreme. Meters use 12 as the end of the track. */
export const UV_METER_MAX = 12;

/* ---- Trend summary ------------------------------------------------------------------- */

export interface TrendExtremes {
  min: number;
  max: number;
  /** Epoch ms of the first hour at the maximum. */
  maxTime: number;
  /** Points that had a value. */
  count: number;
}

/** Lowest and highest value of a series, ignoring missing points. `null` when nothing is known. */
export function trendExtremes<T extends { time: number }>(
  points: readonly T[],
  value: (point: T) => number | null,
): TrendExtremes | null {
  let result: TrendExtremes | null = null;
  for (const point of points) {
    const v = value(point);
    if (v === null || !Number.isFinite(v)) continue;
    if (result === null) {
      result = { min: v, max: v, maxTime: point.time, count: 1 };
      continue;
    }
    result.count += 1;
    if (v < result.min) result.min = v;
    if (v > result.max) {
      result.max = v;
      result.maxTime = point.time;
    }
  }
  return result;
}
