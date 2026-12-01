import type { AqiReading, AqiStandard } from "@/services/weather/models";

export interface AqiBand {
  /** Inclusive upper bound of the band; `Infinity` for the open-ended top band. */
  max: number;
  label: string;
}

/**
 * European Air Quality Index, bands as published by the EEA (revised 2024) and returned by
 * Open-Meteo's `european_aqi`: 0–20 good, 20–40 fair, 40–60 moderate, 60–80 poor,
 * 80–100 very poor, above 100 extremely poor.
 */
export const EUROPEAN_AQI_BANDS: readonly AqiBand[] = [
  { max: 20, label: "Good" },
  { max: 40, label: "Fair" },
  { max: 60, label: "Moderate" },
  { max: 80, label: "Poor" },
  { max: 100, label: "Very poor" },
  { max: Infinity, label: "Extremely poor" },
];

/**
 * US EPA AQI categories (AirNow "AQI Basics"): 0–50 good, 51–100 moderate,
 * 101–150 unhealthy for sensitive groups, 151–200 unhealthy, 201–300 very unhealthy,
 * 301–500 hazardous. Values above 500 are "beyond the AQI" and stay hazardous.
 */
export const US_AQI_BANDS: readonly AqiBand[] = [
  { max: 50, label: "Good" },
  { max: 100, label: "Moderate" },
  { max: 150, label: "Unhealthy for sensitive groups" },
  { max: 200, label: "Unhealthy" },
  { max: 300, label: "Very unhealthy" },
  { max: Infinity, label: "Hazardous" },
];

const BANDS: Record<AqiStandard, readonly AqiBand[]> = { european: EUROPEAN_AQI_BANDS, us: US_AQI_BANDS };

/** Upper end of each scale for meters. EAQI is open-ended; 100 is where "extremely poor" starts. */
export const AQI_SCALE_MAX: Record<AqiStandard, number> = { european: 100, us: 500 };

/**
 * Category for a value, plus its 0-based position on the scale (0 = best) so the UI can
 * shade by grey level without re-deriving bands. `null` when the value is missing or negative.
 */
export function aqiCategory(standard: AqiStandard, value: number | null): { label: string; level: number } | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  const bands = BANDS[standard];
  const level = bands.findIndex((band) => value <= band.max);
  const band = bands[level];
  return band ? { label: band.label, level } : null;
}

export function aqiReading(standard: AqiStandard, value: number | null): AqiReading {
  return {
    standard,
    value,
    category: aqiCategory(standard, value)?.label ?? null,
    scaleMax: AQI_SCALE_MAX[standard],
  };
}
