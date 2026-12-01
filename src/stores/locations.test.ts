import { act, renderHook } from "@testing-library/react";
import type { GeoLocation } from "@/services/weather/models";
import { DEFAULT_LOCATION, locationsStore, LOCATIONS_STORAGE_KEY, MAX_RECENTS, parseLocations, useLocations } from "./locations";

function place(id: string, name = `Place ${id}`): GeoLocation {
  return {
    id,
    name,
    admin1: null,
    country: null,
    countryCode: null,
    latitude: 10,
    longitude: 20,
    timezone: "UTC",
    source: "search",
  };
}

describe("locations", () => {
  beforeEach(() => {
    localStorage.clear();
    locationsStore.reload();
  });

  it("defaults to London", () => {
    const { result } = renderHook(() => useLocations());
    expect(result.current.active).toEqual(DEFAULT_LOCATION);
    expect(result.current.active).toMatchObject({
      id: "geonames:2643743",
      latitude: 51.50853,
      longitude: -0.12574,
      timezone: "Europe/London",
      source: "search",
    });
    expect(result.current.saved).toEqual([]);
    expect(result.current.recents).toEqual([]);
  });

  it("setActive pushes to recents, most recent first, deduplicated, max 8", () => {
    const { result } = renderHook(() => useLocations());
    act(() => {
      for (let i = 0; i < 10; i++) result.current.setActive(place(String(i)));
      result.current.setActive(place("5"));
    });
    expect(result.current.active.id).toBe("5");
    expect(result.current.recents).toHaveLength(MAX_RECENTS);
    expect(result.current.recents.map((p) => p.id)).toEqual(["5", "9", "8", "7", "6", "4", "3", "2"]);
  });

  it("saves, favourites and removes places", () => {
    const { result } = renderHook(() => useLocations());
    act(() => {
      result.current.save(place("a"));
      result.current.save(place("a"));
      result.current.save(place("b"));
    });
    expect(result.current.saved.map((p) => p.id)).toEqual(["a", "b"]);
    expect(result.current.isSaved("a")).toBe(true);
    expect(result.current.saved[0]?.favorite).toBe(false);

    act(() => {
      result.current.toggleFavorite("b");
    });
    expect(result.current.saved[1]?.favorite).toBe(true);

    act(() => {
      result.current.remove("a");
    });
    expect(result.current.isSaved("a")).toBe(false);
    expect(result.current.saved.map((p) => p.id)).toEqual(["b"]);
  });

  it("clears recents", () => {
    const { result } = renderHook(() => useLocations());
    act(() => {
      result.current.setActive(place("x"));
      result.current.clearRecents();
    });
    expect(result.current.recents).toEqual([]);
    expect(result.current.active.id).toBe("x");
  });

  it("persists and restores", () => {
    const { result } = renderHook(() => useLocations());
    act(() => {
      result.current.setActive(place("p", "Paris"));
      result.current.save(place("p", "Paris"));
    });
    locationsStore.reload();
    const { result: again } = renderHook(() => useLocations());
    expect(again.current.active.name).toBe("Paris");
    expect(again.current.saved[0]?.id).toBe("p");
    expect(localStorage.getItem(LOCATIONS_STORAGE_KEY)).toContain("Paris");
  });

  it("survives corrupt storage", () => {
    expect(parseLocations("{oops")).toEqual({ active: DEFAULT_LOCATION, saved: [], recents: [] });
    expect(parseLocations(JSON.stringify({ active: { id: 3 }, saved: "nope", recents: [place("ok"), { bad: true }] }))).toEqual({
      active: DEFAULT_LOCATION,
      saved: [],
      recents: [place("ok")],
    });
    localStorage.setItem(LOCATIONS_STORAGE_KEY, "garbage");
    locationsStore.reload();
    const { result } = renderHook(() => useLocations());
    expect(result.current.active).toEqual(DEFAULT_LOCATION);
  });
});
