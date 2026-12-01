// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, stubFetch } from "@/services/weather/__fixtures__/mockFetch";
import { geocodingParis } from "@/services/weather/__fixtures__/responses";
import { searchPlaces } from "./geocoding.service";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("searchPlaces", () => {
  it("normalises GeoNames results", async () => {
    const urls = stubFetch(jsonResponse(geocodingParis));
    const results = await searchPlaces("  Paris ");
    expect(new URL(urls[0] ?? "").searchParams.get("name")).toBe("Paris");
    expect(results[0]).toEqual({
      id: "geonames:2988507",
      name: "Paris",
      admin1: "Île-de-France Region",
      country: "France",
      countryCode: "FR",
      latitude: 48.85341,
      longitude: 2.3488,
      timezone: "Europe/Paris",
      source: "search",
    });
    expect(results[1]?.countryCode).toBe("US");
  });

  it("returns [] when the geocoder omits `results` (no matches)", async () => {
    stubFetch(jsonResponse({ generationtime_ms: 0.12 }));
    await expect(searchPlaces("zzqxqzz")).resolves.toEqual([]);
  });

  it("does not call the API below two characters", async () => {
    const urls = stubFetch();
    await expect(searchPlaces("a")).resolves.toEqual([]);
    expect(urls).toHaveLength(0);
  });

  it("maps 429 to rate-limit", async () => {
    stubFetch(jsonResponse({ error: true, reason: "Too many requests" }, 429));
    await expect(searchPlaces("Paris")).rejects.toMatchObject({ kind: "rate-limit" });
  });
});
