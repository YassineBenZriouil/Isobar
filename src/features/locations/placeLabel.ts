import { formatCoordinates } from "@/lib/format";
import type { GeoLocation } from "@/services/weather/models";
import type { SavedLocation } from "@/stores";

type PlaceLabelFields = Pick<GeoLocation, "admin1" | "country" | "name" | "latitude" | "longitude">;

/**
 * "England, United Kingdom": region and country, skipping missing or repeated parts. A place with
 * neither (device location, a point picked on the map) gets its coordinates: "51.51° N, 0.13° W".
 */
export function placeDetail(location: PlaceLabelFields): string {
  const parts = [location.admin1, location.country].filter(
    (part): part is string => part !== null && part !== "" && part !== location.name,
  );
  if (parts.length === 0) return formatCoordinates(location.latitude, location.longitude);
  return [...new Set(parts)].join(", ");
}

/** "London, England, United Kingdom", for accessible names. */
export function placeFullName(location: PlaceLabelFields): string {
  const detail = placeDetail(location);
  return detail === "" ? location.name : `${location.name}, ${detail}`;
}

/** Keeps the first occurrence of each id. */
export function uniquePlaces<T extends { id: string }>(places: readonly T[]): T[] {
  const seen = new Set<string>();
  return places.filter((place) => {
    if (seen.has(place.id)) return false;
    seen.add(place.id);
    return true;
  });
}

/** `geo:<lat 2dp>,<lon 2dp>`: the id for places that come from coordinates, not the geocoder. */
export function coordinateId(latitude: number, longitude: number): string {
  return `geo:${latitude.toFixed(2)},${longitude.toFixed(2)}`;
}

/** Rounded to 2 decimals (about 1 km): enough for a forecast, and no more precise than needed. */
export function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Favourites first, then the order the places were saved in. */
export function sortSaved(saved: readonly SavedLocation[]): SavedLocation[] {
  return [...saved].sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.savedAt - b.savedAt);
}
