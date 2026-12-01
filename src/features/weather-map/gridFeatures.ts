import { formatCompassName, formatPercent, formatPrecipitation, formatTemperature, formatWind } from "@/lib/format";
import type { GridSample, MapBounds } from "@/services/weather/models";
import type { Preferences } from "@/stores";

export type MapLayerId = "radar" | "temperature" | "wind" | "cloud" | "precipitation";
export type GridLayerId = Exclude<MapLayerId, "radar">;

export const MAP_LAYERS: readonly { value: MapLayerId; label: string }[] = [
  { value: "radar", label: "Radar" },
  { value: "temperature", label: "Temperature" },
  { value: "wind", label: "Wind" },
  { value: "cloud", label: "Cloud cover" },
  { value: "precipitation", label: "Precipitation" },
];

export function isGridLayer(layer: MapLayerId): layer is GridLayerId {
  return layer !== "radar";
}

/** GeoJSON property that holds each layer's preformatted label. */
export const LABEL_PROPERTY: Record<GridLayerId, string> = {
  temperature: "temperatureLabel",
  wind: "windLabel",
  cloud: "cloudLabel",
  precipitation: "precipitationLabel",
};

export interface GridFeatureProperties {
  temperatureLabel: string;
  windLabel: string;
  cloudLabel: string;
  precipitationLabel: string;
  /** Direction the wind blows TO, for the arrow icon (0 = north). */
  windRotation: number | null;
  hasWind: boolean;
  cloud: number | null;
  precipitation: number | null;
  hasTemperature: boolean;
  hasCloud: boolean;
  hasPrecipitation: boolean;
}

export interface GridFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: GridFeatureProperties;
}

export interface GridFeatureCollection {
  type: "FeatureCollection";
  features: GridFeature[];
}

type UnitPrefs = Pick<Preferences, "temperatureUnit" | "windUnit" | "precipitationUnit">;

/** Samples as GeoJSON points, with labels in the user's units. Missing values stay unlabelled. */
export function gridToGeoJSON(samples: readonly GridSample[], prefs: UnitPrefs): GridFeatureCollection {
  return {
    type: "FeatureCollection",
    features: samples.map((sample) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [sample.longitude, sample.latitude] },
      properties: {
        temperatureLabel: sample.temperature === null ? "" : formatTemperature(sample.temperature, prefs, { withUnit: false }),
        windLabel: sample.windSpeed === null ? "" : formatWind(sample.windSpeed, prefs),
        cloudLabel: sample.cloudCover === null ? "" : formatPercent(sample.cloudCover),
        precipitationLabel: sample.precipitation === null ? "" : formatPrecipitation(sample.precipitation, prefs),
        windRotation: sample.windDirection === null ? null : (sample.windDirection + 180) % 360,
        hasWind: sample.windSpeed !== null && sample.windDirection !== null,
        cloud: sample.cloudCover,
        precipitation: sample.precipitation,
        hasTemperature: sample.temperature !== null,
        hasCloud: sample.cloudCover !== null,
        hasPrecipitation: sample.precipitation !== null,
      },
    })),
  };
}

export interface ValueRow {
  key: string;
  place: string;
  value: string;
}

function coordinate(value: number, positive: string, negative: string): string {
  return `${Math.abs(value).toFixed(2)}° ${value >= 0 ? positive : negative}`;
}

/** "51.50° N, 0.12° W" */
export function formatCoordinates(latitude: number, longitude: number): string {
  return `${coordinate(latitude, "N", "S")}, ${coordinate(longitude, "E", "W")}`;
}

/** The text alternative for the map: one row per sample, north to south, west to east. */
export function valuesInView(samples: readonly GridSample[], layer: GridLayerId, prefs: UnitPrefs): ValueRow[] {
  return [...samples]
    .sort((a, b) => b.latitude - a.latitude || a.longitude - b.longitude)
    .map((sample) => {
      let value: string;
      switch (layer) {
        case "temperature":
          value = formatTemperature(sample.temperature, prefs);
          break;
        case "wind": {
          const speed = formatWind(sample.windSpeed, prefs);
          value = sample.windDirection === null ? speed : `${speed} from ${formatCompassName(sample.windDirection)}`;
          break;
        }
        case "cloud":
          value = formatPercent(sample.cloudCover);
          break;
        case "precipitation":
          value = formatPrecipitation(sample.precipitation, prefs);
          break;
      }
      return {
        key: `${sample.latitude},${sample.longitude}`,
        place: formatCoordinates(sample.latitude, sample.longitude),
        value,
      };
    });
}

/** MapLibre bounds as the service's MapBounds, latitudes clamped to the Web Mercator range. */
export function toMapBounds(bounds: { getNorth(): number; getSouth(): number; getEast(): number; getWest(): number }): MapBounds {
  const clampLat = (value: number) => Math.max(-85, Math.min(85, value));
  let west = bounds.getWest();
  let east = bounds.getEast();
  // Zoomed far out, the view can span more than the world: sample the whole width once.
  if (east - west >= 360) {
    west = -180;
    east = 180;
  }
  const wrap = (value: number) => ((((value + 180) % 360) + 360) % 360) - 180;
  return {
    north: clampLat(bounds.getNorth()),
    south: clampLat(bounds.getSouth()),
    east: east === 180 ? 180 : wrap(east),
    west: west === -180 ? -180 : wrap(west),
  };
}

/**
 * A 32 px upward arrow as an SDF-ready alpha mask (RGBA, white with alpha), so MapLibre can
 * tint it with `icon-color` from the palette. Built from geometry: no canvas, no image file.
 */
export function arrowImage(size = 32): { width: number; height: number; data: Uint8Array } {
  const data = new Uint8Array(size * size * 4);
  const c = size / 2;
  const insideArrow = (x: number, y: number): boolean => {
    // Head: triangle from the top centre to a base at 45% height.
    const headBase = size * 0.45;
    const headHalf = size * 0.3;
    if (y >= size * 0.1 && y <= headBase) {
      const t = (y - size * 0.1) / (headBase - size * 0.1);
      return Math.abs(x - c) <= headHalf * t;
    }
    // Shaft.
    return y > headBase && y <= size * 0.9 && Math.abs(x - c) <= size * 0.07;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const on = insideArrow(x + 0.5, y + 0.5);
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = on ? 255 : 0;
    }
  }
  return { width: size, height: size, data };
}
