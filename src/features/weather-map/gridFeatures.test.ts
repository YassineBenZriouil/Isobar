import type { GridSample } from "@/services/weather/models";
import { formatCoordinates } from "@/lib/format";
import { arrowImage, gridToGeoJSON, toMapBounds, valuesInView } from "./gridFeatures";
import { displayedFrame, minutesAgo, nextFrame } from "./radar";

const prefs = { temperatureUnit: "celsius", windUnit: "kmh", precipitationUnit: "mm" } as const;

const samples: GridSample[] = [
  { latitude: 50, longitude: 1, temperature: 7.6, windSpeed: 20, windDirection: 270, cloudCover: 80, precipitation: 0.4 },
  { latitude: 52, longitude: -1, temperature: null, windSpeed: null, windDirection: null, cloudCover: null, precipitation: null },
];

describe("gridToGeoJSON", () => {
  it("builds points with labels in the user's units", () => {
    const collection = gridToGeoJSON(samples, prefs);
    expect(collection.features).toHaveLength(2);
    const [first, second] = collection.features;
    expect(first?.geometry.coordinates).toEqual([1, 50]);
    expect(first?.properties).toMatchObject({
      temperatureLabel: "8°",
      windLabel: "20 km/h",
      cloudLabel: "80%",
      precipitationLabel: "0.4 mm",
      windRotation: 90,
      hasWind: true,
    });
    expect(second?.properties).toMatchObject({ temperatureLabel: "", hasWind: false, hasTemperature: false });
  });
});

describe("valuesInView", () => {
  it("lists samples north to south with full values", () => {
    const rows = valuesInView(samples, "wind", prefs);
    expect(rows.map((row) => row.place)).toEqual(["52.00° N, 1.00° W", "50.00° N, 1.00° E"]);
    expect(rows[1]?.value).toBe("20 km/h from west");
    expect(rows[0]?.value).toBe("—");
  });

  it("formats coordinates with hemispheres", () => {
    expect(formatCoordinates(-33.87, 151.21)).toBe("33.87° S, 151.21° E");
  });
});

describe("toMapBounds", () => {
  const bounds = (north: number, south: number, east: number, west: number) => ({
    getNorth: () => north,
    getSouth: () => south,
    getEast: () => east,
    getWest: () => west,
  });

  it("clamps latitudes and wraps longitudes", () => {
    expect(toMapBounds(bounds(89, -89, 190, 170))).toEqual({ north: 85, south: -85, east: -170, west: 170 });
    expect(toMapBounds(bounds(10, 0, 400, -300))).toEqual({ north: 10, south: 0, east: 180, west: -180 });
  });
});

describe("arrowImage", () => {
  it("is a square white alpha mask with an opaque shaft and transparent corners", () => {
    const image = arrowImage(32);
    expect(image.data).toHaveLength(32 * 32 * 4);
    const alpha = (x: number, y: number) => image.data[(y * 32 + x) * 4 + 3];
    expect(alpha(16, 24)).toBe(255);
    expect(alpha(0, 0)).toBe(0);
    expect(alpha(31, 31)).toBe(0);
  });
});

describe("radar frames", () => {
  it("shows the latest frame by default and loops while playing", () => {
    expect(displayedFrame(null, 12)).toBe(11);
    expect(displayedFrame(20, 12)).toBe(11);
    expect(displayedFrame(null, 0)).toBe(-1);
    expect(nextFrame(11, 12)).toBe(0);
    expect(nextFrame(3, 12)).toBe(4);
  });

  it("describes frame age", () => {
    expect(minutesAgo(0, 30_000)).toBe("Just now");
    expect(minutesAgo(0, 20 * 60_000)).toBe("20 min ago");
  });
});
