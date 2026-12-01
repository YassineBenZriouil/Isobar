import { z } from "zod";
import { buildUrl, fetchJson } from "@/services/http";
import type { GeoLocation } from "@/services/weather/models";

const SEARCH_URL = "https://geocoding-api.open-meteo.com/v1/search";

/** The geocoder needs at least two characters to return anything useful. */
export const MIN_SEARCH_LENGTH = 2;
const RESULT_COUNT = 10;

const resultSchema = z.object({
  id: z.number(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  country: z.string().optional(),
  country_code: z.string().optional(),
  admin1: z.string().optional(),
  timezone: z.string().optional(),
});

/** No matches → the `results` key is absent entirely (verified), not an empty array. */
const searchSchema = z.object({ results: z.array(resultSchema).optional() });

export type GeocodingResponse = z.infer<typeof searchSchema>;

/** Results are GeoNames records (CC BY 4.0); the id is the GeoNames id. */
export function normalizeSearch(raw: GeocodingResponse): GeoLocation[] {
  return (raw.results ?? []).map((result) => ({
    id: `geonames:${result.id}`,
    name: result.name,
    admin1: result.admin1 ?? null,
    country: result.country ?? null,
    countryCode: result.country_code ?? null,
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone ?? null,
    source: "search",
  }));
}

/**
 * Place search. An empty array means "no matches" (a valid answer the UI shows as such);
 * transport and shape failures throw `WeatherServiceError`.
 */
export async function searchPlaces(query: string, options: { signal?: AbortSignal; language?: string } = {}): Promise<GeoLocation[]> {
  const name = query.trim();
  if (name.length < MIN_SEARCH_LENGTH) return [];
  const url = buildUrl(SEARCH_URL, {
    name,
    count: RESULT_COUNT,
    language: options.language ?? "en",
    format: "json",
  });
  const raw = await fetchJson(url, searchSchema, "open-meteo", { signal: options.signal });
  return normalizeSearch(raw);
}
