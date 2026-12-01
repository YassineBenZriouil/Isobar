import {
  accessibleText,
  formatCompassDirection,
  formatCompassName,
  formatDay,
  formatDistance,
  formatDuration,
  formatPercent,
  formatPrecipitation,
  formatPressure,
  formatTemperature,
  formatCoordinates,
  formatHour,
  formatShortDate,
  formatTime,
  formatWind,
  NOT_AVAILABLE,
} from "./format";

// jsdom reports navigator.language as en-US.
const metric = {
  temperatureUnit: "celsius",
  windUnit: "kmh",
  precipitationUnit: "mm",
  pressureUnit: "hpa",
  distanceUnit: "km",
  timeFormat: "24h",
} as const;

const imperial = {
  temperatureUnit: "fahrenheit",
  windUnit: "mph",
  precipitationUnit: "inch",
  pressureUnit: "inhg",
  distanceUnit: "mi",
  timeFormat: "12h",
} as const;

describe("value formatting", () => {
  it("formats temperature with and without unit", () => {
    expect(formatTemperature(12.4, metric)).toBe("12°C");
    expect(formatTemperature(12.4, metric, { withUnit: false })).toBe("12°");
    expect(formatTemperature(0, imperial)).toBe("32°F");
    expect(formatTemperature(-0.3, metric)).toBe("0°C");
  });

  it("formats wind, precipitation, pressure and distance", () => {
    expect(formatWind(18.4, metric)).toBe("18 km/h");
    expect(formatWind(16.09344, imperial)).toBe("10 mph");
    expect(formatWind(10, { windUnit: "ms" })).toBe("2.8 m/s");
    expect(formatPrecipitation(2.44, metric)).toBe("2.4 mm");
    expect(formatPrecipitation(2.54, imperial)).toBe("0.1 in");
    expect(formatPressure(1013.25, metric)).toBe("1013 hPa");
    expect(formatPressure(1013.25, imperial)).toBe("29.92 inHg");
    expect(formatDistance(24_000, metric)).toBe("24 km");
    expect(formatDistance(800, metric)).toBe("0.8 km");
  });

  it("formats percent and compass direction", () => {
    expect(formatPercent(45.6)).toBe("46%");
    expect(formatCompassDirection(0)).toBe("N");
    expect(formatCompassDirection(315)).toBe("NW");
    expect(formatCompassDirection(350)).toBe("N");
    expect(formatCompassDirection(-45)).toBe("NW");
    expect(formatCompassName(225)).toBe("southwest");
  });

  it("renders null as an em dash read as 'not available'", () => {
    const missing = [
      formatTemperature(null, metric),
      formatWind(null, metric),
      formatPrecipitation(null, metric),
      formatPressure(null, metric),
      formatDistance(null, metric),
      formatPercent(null),
      formatCompassDirection(null),
      formatTime(null, "UTC", metric),
      formatDay(null, "UTC"),
      formatDuration(null),
    ];
    for (const value of missing) expect(value).toBe(NOT_AVAILABLE);
    expect(accessibleText(NOT_AVAILABLE)).toBe("not available");
    expect(accessibleText("12°C")).toBe("12°C");
  });

  it("formats durations", () => {
    expect(formatDuration(45 * 60)).toBe("45 min");
    expect(formatDuration(2 * 3600)).toBe("2 h");
    expect(formatDuration(10 * 3600 + 32 * 60)).toBe("10 h 32 min");
  });
});

describe("time formatting in the location's time zone", () => {
  // 2026-12-01T12:00:00Z
  const noonUtc = Date.UTC(2026, 11, 1, 12, 0);

  it("formats clock time in the given zone, not the browser's", () => {
    expect(formatTime(noonUtc, "Europe/London", metric)).toBe("12:00");
    expect(formatTime(noonUtc, "Asia/Tokyo", metric)).toBe("21:00");
    expect(formatTime(noonUtc, "America/New_York", metric)).toBe("07:00");
    expect(formatTime(noonUtc, "Asia/Kolkata", metric)).toBe("17:30");
  });

  it("respects the 12h / 24h preference", () => {
    expect(formatTime(noonUtc, "Asia/Tokyo", imperial)).toMatch(/^9:00\sPM$/);
    expect(formatTime(Date.UTC(2026, 11, 1, 0, 5), "UTC", metric)).toBe("00:05");
  });

  it("pads 24-hour times in every locale and leaves 12-hour times unpadded", () => {
    const early = Date.UTC(2026, 11, 1, 6, 33);
    const midnight = Date.UTC(2026, 11, 1, 0, 0);
    for (const locale of ["en-US", "en-GB", "de-DE", "fr-FR"]) {
      vi.spyOn(navigator, "language", "get").mockReturnValue(locale);
      expect(formatTime(early, "UTC", metric)).toBe("06:33");
      expect(formatTime(midnight, "UTC", metric)).toBe("00:00");
      expect(formatHour(early, "UTC", metric)).toMatch(/^06\b/);
      expect(formatHour(midnight, "UTC", metric)).toMatch(/^00\b/);
      vi.restoreAllMocks();
    }
    expect(formatTime(early, "UTC", imperial)).toMatch(/^6:33\sAM$/);
    expect(formatHour(early, "UTC", imperial)).toMatch(/^6\sAM$/);
  });

  it("follows the locale's clock on auto", () => {
    const early = Date.UTC(2026, 11, 1, 6, 33);
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-GB");
    expect(formatTime(early, "UTC", { timeFormat: "auto" })).toBe("06:33");
    expect(formatHour(early, "UTC", { timeFormat: "auto" })).toBe("06");
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
    expect(formatTime(early, "UTC", { timeFormat: "auto" })).toMatch(/^6:33\sAM$/);
    vi.restoreAllMocks();
  });

  it("formats a short date in the location's zone and the locale's order", () => {
    const lateUtc = Date.UTC(2026, 10, 24, 23, 30);
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-GB");
    expect(formatShortDate(lateUtc, "Europe/London")).toBe("24 Nov");
    expect(formatShortDate(lateUtc, "Asia/Tokyo")).toBe("25 Nov");
    vi.spyOn(navigator, "language", "get").mockReturnValue("en-US");
    expect(formatShortDate(lateUtc, null)).toBe("Nov 24");
    vi.restoreAllMocks();
  });

  it("formats coordinates with hemisphere letters", () => {
    expect(formatCoordinates(51.5074, -0.1278)).toBe("51.51° N, 0.13° W");
    expect(formatCoordinates(-33.8688, 151.2093)).toBe("33.87° S, 151.21° E");
    expect(formatCoordinates(0, 0)).toBe("0.00° N, 0.00° E");
    expect(formatCoordinates(-0.001, 0)).toBe("0.00° N, 0.00° E");
  });

  it("falls back to UTC when the zone is unknown", () => {
    expect(formatTime(noonUtc, null, metric)).toBe("12:00");
  });

  it("follows daylight saving at the location", () => {
    const julyNoonUtc = Date.UTC(2026, 6, 1, 12, 0);
    expect(formatTime(julyNoonUtc, "Europe/London", metric)).toBe("13:00");
    expect(formatTime(julyNoonUtc, "America/New_York", metric)).toBe("08:00");
  });

  it("formats the weekday on the location's calendar date", () => {
    // 2026-12-01T23:30Z: Tuesday in London and Los Angeles, already Wednesday in Tokyo.
    const lateUtc = Date.UTC(2026, 11, 1, 23, 30);
    expect(formatDay(lateUtc, "Europe/London")).toBe("Tue");
    expect(formatDay(lateUtc, "Asia/Tokyo")).toBe("Wed");
    expect(formatDay(lateUtc, "America/Los_Angeles", { weekday: "long" })).toBe("Tuesday");
    expect(formatDay(Date.UTC(2026, 11, 1, 3, 0), "America/Los_Angeles")).toBe("Mon");
    expect(formatDay(lateUtc, "Asia/Tokyo", { withDate: true })).toMatch(/Wed/);
    expect(formatDay(lateUtc, "Asia/Tokyo", { withDate: true })).toMatch(/Dec 2|2 Dec/);
  });
});
