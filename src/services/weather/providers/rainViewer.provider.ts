import { z } from "zod";
import { fetchJson } from "@/services/http";
import type { RadarBundle } from "@/services/weather/models";

const WEATHER_MAPS_URL = "https://api.rainviewer.com/public/weather-maps.json";

/** "Weather data by RainViewer" with a link to rainviewer.com is mandatory under the free terms. */
export const RAINVIEWER_ATTRIBUTION = "Weather data by RainViewer";
export const RAINVIEWER_ATTRIBUTION_URL = "https://www.rainviewer.com/";

/** Documented maximum; z8+ returns a "Zoom Level Not Supported" placeholder tile (verified). */
export const RAINVIEWER_MAX_ZOOM = 7;
/** Tiles come in 256 or 512 px. */
export const RAINVIEWER_TILE_SIZE = 256;
/**
 * Colour scheme 2 ("Universal Blue") is the only scheme the public API still serves: requests
 * for 0 (black and white), 1, 4 or 8 return byte-identical scheme-2 tiles (verified 2026-12-01).
 * For the greyscale UI, desaturate the layer in MapLibre (`raster-saturation: -1`).
 */
export const RAINVIEWER_COLOR_SCHEME = 2;
/** `{smooth}_{snow}`: smoothed, snow not drawn in a separate palette. */
const TILE_OPTIONS = "1_0";

const frameSchema = z.object({ time: z.number(), path: z.string() });

const weatherMapsSchema = z.object({
  host: z.string(),
  radar: z.object({
    past: z.array(frameSchema),
    nowcast: z.array(frameSchema).optional(),
  }),
});

export type RainViewerWeatherMaps = z.infer<typeof weatherMapsSchema>;

export function normalizeRadar(raw: RainViewerWeatherMaps, fetchedAt: number = Date.now()): RadarBundle {
  return {
    frames: raw.radar.past.map((frame) => ({
      // RainViewer documents `time` as frame generation time (UTC seconds), the closest it gives to scan time.
      time: frame.time * 1000,
      tileUrl: `${raw.host}${frame.path}/${RAINVIEWER_TILE_SIZE}/{z}/{x}/{y}/${RAINVIEWER_COLOR_SCHEME}/${TILE_OPTIONS}.png`,
    })),
    maxZoom: RAINVIEWER_MAX_ZOOM,
    tileSize: RAINVIEWER_TILE_SIZE,
    provenance: {
      provider: "rainviewer",
      product: "RainViewer Weather Maps API (radar, past 2 hours)",
      fetchedAt,
      attribution: RAINVIEWER_ATTRIBUTION,
      attributionUrl: RAINVIEWER_ATTRIBUTION_URL,
    },
  };
}

export async function fetchRadarFrames(signal?: AbortSignal): Promise<RadarBundle> {
  const raw = await fetchJson(WEATHER_MAPS_URL, weatherMapsSchema, "rainviewer", { signal });
  return normalizeRadar(raw);
}
