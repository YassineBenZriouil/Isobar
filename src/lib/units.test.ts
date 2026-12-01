import {
  convertDistance,
  convertPrecipitation,
  convertPressure,
  convertTemperature,
  convertWind,
} from "./units";

describe("units", () => {
  it("converts temperature", () => {
    expect(convertTemperature(0, "fahrenheit")).toBe(32);
    expect(convertTemperature(100, "fahrenheit")).toBe(212);
    expect(convertTemperature(-40, "fahrenheit")).toBe(-40);
    expect(convertTemperature(21.5, "celsius")).toBe(21.5);
  });

  it("converts wind from km/h", () => {
    expect(convertWind(36, "ms")).toBeCloseTo(10);
    expect(convertWind(1.609344, "mph")).toBeCloseTo(1);
    expect(convertWind(1.852, "kn")).toBeCloseTo(1);
    expect(convertWind(20, "kmh")).toBe(20);
  });

  it("converts precipitation, pressure and distance", () => {
    expect(convertPrecipitation(25.4, "inch")).toBeCloseTo(1);
    expect(convertPressure(1013.25, "inhg")).toBeCloseTo(29.92, 2);
    expect(convertDistance(1609.344, "mi")).toBeCloseTo(1);
    expect(convertDistance(2500, "km")).toBe(2.5);
  });

  it("passes null and non-finite values through as null", () => {
    expect(convertTemperature(null, "fahrenheit")).toBeNull();
    expect(convertWind(null, "mph")).toBeNull();
    expect(convertPressure(Number.NaN, "hpa")).toBeNull();
  });
});
