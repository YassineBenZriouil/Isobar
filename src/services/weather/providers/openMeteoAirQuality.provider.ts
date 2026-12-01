import { z } from "zod";
import { buildUrl, fetchJson } from "@/services/http";
import type { AirQualityBundle, GeoLocation, PollenId, PollutantId } from "@/services/weather/models";
import { aqiReading } from "@/services/weather/normalization/aqi";
import { secondsToMs } from "@/services/weather/normalization/time";
import { at, nullableNumber, openMeteoProvenance, series } from "./openMeteo.provider";

const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const AIR_QUALITY_HOURS = 48;

const POLLUTANTS = [
  "pm2_5",
  "pm10",
  "carbon_monoxide",
  "nitrogen_dioxide",
  "ozone",
  "sulphur_dioxide",
] as const satisfies readonly PollutantId[];

const POLLEN = ["alder", "birch", "grass", "mugwort", "olive", "ragweed"] as const satisfies readonly PollenId[];

const airQualitySchema = z.object({
  timezone: z.string(),
  current: z.object({
    time: z.number(),
    european_aqi: nullableNumber,
    us_aqi: nullableNumber,
    pm2_5: nullableNumber,
    pm10: nullableNumber,
    carbon_monoxide: nullableNumber,
    nitrogen_dioxide: nullableNumber,
    ozone: nullableNumber,
    sulphur_dioxide: nullableNumber,
    uv_index: nullableNumber,
    alder_pollen: nullableNumber,
    birch_pollen: nullableNumber,
    grass_pollen: nullableNumber,
    mugwort_pollen: nullableNumber,
    olive_pollen: nullableNumber,
    ragweed_pollen: nullableNumber,
  }),
  hourly: z.object({
    time: z.array(z.number()),
    european_aqi: series,
    us_aqi: series,
    pm2_5: series,
    pm10: series,
  }),
});

export type OpenMeteoAirQualityResponse = z.infer<typeof airQualitySchema>;

/**
 * Pollen comes from the CAMS European domain only. Outside it Open-Meteo returns `null` for every
 * pollen variable (verified for New York), while a covered location out of season returns 0s.
 * All-null therefore means "no coverage here" and the whole object becomes `null`.
 */
export function normalizePollen(current: OpenMeteoAirQualityResponse["current"]): Record<PollenId, number | null> | null {
  const pollen: Record<PollenId, number | null> = {
    alder: current.alder_pollen,
    birch: current.birch_pollen,
    grass: current.grass_pollen,
    mugwort: current.mugwort_pollen,
    olive: current.olive_pollen,
    ragweed: current.ragweed_pollen,
  };
  return POLLEN.every((id) => pollen[id] === null) ? null : pollen;
}

export function normalizeAirQuality(raw: OpenMeteoAirQualityResponse, fetchedAt: number = Date.now()): AirQualityBundle {
  const { current, hourly } = raw;
  const pollutants: Record<PollutantId, number | null> = {
    pm2_5: current.pm2_5,
    pm10: current.pm10,
    carbon_monoxide: current.carbon_monoxide,
    nitrogen_dioxide: current.nitrogen_dioxide,
    ozone: current.ozone,
    sulphur_dioxide: current.sulphur_dioxide,
  };
  return {
    time: secondsToMs(current.time),
    timezone: raw.timezone,
    european: aqiReading("european", current.european_aqi),
    us: aqiReading("us", current.us_aqi),
    pollutants,
    pollen: normalizePollen(current),
    uvIndex: current.uv_index,
    hourly: hourly.time.map((time, i) => ({
      time: secondsToMs(time),
      europeanAqi: at(hourly.european_aqi, i),
      usAqi: at(hourly.us_aqi, i),
      pm2_5: at(hourly.pm2_5, i),
      pm10: at(hourly.pm10, i),
    })),
    provenance: openMeteoProvenance("Open-Meteo Air Quality API (CAMS)", fetchedAt),
  };
}

export async function fetchAirQuality(location: GeoLocation, signal?: AbortSignal): Promise<AirQualityBundle> {
  const url = buildUrl(AIR_QUALITY_URL, {
    latitude: location.latitude,
    longitude: location.longitude,
    current: ["european_aqi", "us_aqi", ...POLLUTANTS, "uv_index", ...POLLEN.map((id) => `${id}_pollen`)],
    hourly: ["european_aqi", "us_aqi", "pm2_5", "pm10"],
    forecast_hours: AIR_QUALITY_HOURS,
    timezone: "auto",
    timeformat: "unixtime",
  });
  const raw = await fetchJson(url, airQualitySchema, "open-meteo", { signal });
  return normalizeAirQuality(raw);
}
