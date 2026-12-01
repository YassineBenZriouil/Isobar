import { useSyncExternalStore } from "react";
import { z } from "zod";
import { createPersistedStore, safeJsonParse } from "@/lib/storage";
import type { GeoLocation } from "@/services/weather/models";

export const LOCATIONS_STORAGE_KEY = "weather.locations";
export const MAX_RECENTS = 8;

export type SavedLocation = GeoLocation & { favorite: boolean; savedAt: number };

export interface LocationsState {
  active: GeoLocation;
  saved: SavedLocation[];
  recents: GeoLocation[];
}

export const DEFAULT_LOCATION: GeoLocation = {
  id: "geonames:2643743",
  name: "London",
  admin1: "England",
  country: "United Kingdom",
  countryCode: "GB",
  latitude: 51.50853,
  longitude: -0.12574,
  timezone: "Europe/London",
  source: "search",
};

const geoLocationSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  admin1: z.string().nullable(),
  country: z.string().nullable(),
  countryCode: z.string().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().nullable(),
  source: z.enum(["search", "device"]),
}) satisfies z.ZodType<GeoLocation>;

const savedLocationSchema = geoLocationSchema.extend({
  favorite: z.boolean(),
  savedAt: z.number(),
}) satisfies z.ZodType<SavedLocation>;

/** Drops invalid entries one by one instead of discarding the whole list. */
function listOf<T>(item: z.ZodType<T>) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((entries) =>
      entries.flatMap((entry) => {
        const parsed = item.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
      }),
    );
}

const storedSchema = z.object({
  active: geoLocationSchema.catch(DEFAULT_LOCATION),
  saved: listOf(savedLocationSchema),
  recents: listOf(geoLocationSchema),
});

function defaultState(): LocationsState {
  return { active: DEFAULT_LOCATION, saved: [], recents: [] };
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

export function parseLocations(raw: string | null): LocationsState {
  const result = storedSchema.safeParse(safeJsonParse(raw));
  if (!result.success) return defaultState();
  return {
    active: result.data.active,
    saved: uniqueById(result.data.saved),
    recents: uniqueById(result.data.recents).slice(0, MAX_RECENTS),
  };
}

export const locationsStore = createPersistedStore<LocationsState>({
  key: LOCATIONS_STORAGE_KEY,
  parse: parseLocations,
  serialize: (value) => JSON.stringify(value),
});

/** Strips extra fields (e.g. from a SavedLocation) so only a GeoLocation is stored. */
function toGeoLocation(location: GeoLocation): GeoLocation {
  const { id, name, admin1, country, countryCode, latitude, longitude, timezone, source } = location;
  return { id, name, admin1, country, countryCode, latitude, longitude, timezone, source };
}

export const locationActions = {
  setActive(location: GeoLocation): void {
    const clean = toGeoLocation(location);
    locationsStore.update((state) => ({
      ...state,
      active: clean,
      recents: [clean, ...state.recents.filter((item) => item.id !== clean.id)].slice(0, MAX_RECENTS),
    }));
  },
  save(location: GeoLocation): void {
    locationsStore.update((state) =>
      state.saved.some((item) => item.id === location.id)
        ? state
        : {
            ...state,
            saved: [...state.saved, { ...toGeoLocation(location), favorite: false, savedAt: Date.now() }],
          },
    );
  },
  remove(id: string): void {
    locationsStore.update((state) => ({ ...state, saved: state.saved.filter((item) => item.id !== id) }));
  },
  toggleFavorite(id: string): void {
    locationsStore.update((state) => ({
      ...state,
      saved: state.saved.map((item) => (item.id === id ? { ...item, favorite: !item.favorite } : item)),
    }));
  },
  isSaved(id: string): boolean {
    return locationsStore.getSnapshot().saved.some((item) => item.id === id);
  },
  clearRecents(): void {
    locationsStore.update((state) => ({ ...state, recents: [] }));
  },
};

export function useLocations(): LocationsState & typeof locationActions {
  const state = useSyncExternalStore(
    locationsStore.subscribe,
    locationsStore.getSnapshot,
    locationsStore.getSnapshot,
  );
  return {
    ...state,
    ...locationActions,
    // Read from the rendered snapshot so the answer matches what is on screen.
    isSaved: (id: string) => state.saved.some((item) => item.id === id),
  };
}
