import { act, renderHook } from "@testing-library/react";
import {
  defaultPreferences,
  parsePreferences,
  preferencesStore,
  PREFERENCES_STORAGE_KEY,
  usePreferences,
} from "./preferences";

describe("preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    preferencesStore.reload();
  });

  it("derives unit defaults from the locale", () => {
    expect(defaultPreferences("en-US")).toMatchObject({
      temperatureUnit: "fahrenheit",
      windUnit: "mph",
      precipitationUnit: "inch",
      pressureUnit: "inhg",
      distanceUnit: "mi",
    });
    expect(defaultPreferences("en-GB")).toMatchObject({
      temperatureUnit: "celsius",
      windUnit: "mph",
      precipitationUnit: "mm",
      pressureUnit: "hpa",
      distanceUnit: "mi",
    });
    expect(defaultPreferences("fr-FR")).toMatchObject({
      temperatureUnit: "celsius",
      windUnit: "kmh",
      distanceUnit: "km",
      timeFormat: "auto",
      forecastDays: 7,
    });
    expect(defaultPreferences("not a locale").temperatureUnit).toBe("celsius");
  });

  it("persists changes under weather.preferences", () => {
    const { result } = renderHook(() => usePreferences());
    act(() => {
      result.current.setPreference("temperatureUnit", "celsius");
      result.current.setPreference("forecastDays", 14);
    });
    expect(result.current.preferences.temperatureUnit).toBe("celsius");
    expect(result.current.preferences.forecastDays).toBe(14);
    const stored: unknown = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "null");
    expect(stored).toMatchObject({ temperatureUnit: "celsius", forecastDays: 14 });
  });

  it("restores persisted values", () => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ windUnit: "kn", timeFormat: "24h" }));
    preferencesStore.reload();
    const { result } = renderHook(() => usePreferences());
    expect(result.current.preferences.windUnit).toBe("kn");
    expect(result.current.preferences.timeFormat).toBe("24h");
  });

  it("falls back to defaults on corrupt storage, field by field", () => {
    const defaults = defaultPreferences();
    expect(parsePreferences("{not json")).toEqual(defaults);
    expect(parsePreferences("[1,2]")).toEqual(defaults);
    expect(parsePreferences("null")).toEqual(defaults);
    expect(parsePreferences(JSON.stringify({ windUnit: "furlongs", forecastDays: 10, pressureUnit: "inhg" }))).toEqual({
      ...defaults,
      pressureUnit: "inhg",
    });
  });
});
