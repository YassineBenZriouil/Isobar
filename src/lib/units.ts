/**
 * Unit conversion from the canonical units in `services/weather/models` (°C, km/h, mm,
 * hPa, metres) to the user's units. Numbers in, numbers out: charts use these directly,
 * `format.ts` turns them into display strings. `null` (missing data) passes through.
 */

export type TemperatureUnit = "celsius" | "fahrenheit";
export type WindUnit = "kmh" | "mph" | "ms" | "kn";
export type PrecipitationUnit = "mm" | "inch";
export type PressureUnit = "hpa" | "inhg";
export type DistanceUnit = "km" | "mi";

export const TEMPERATURE_UNITS = ["celsius", "fahrenheit"] as const satisfies readonly TemperatureUnit[];
export const WIND_UNITS = ["kmh", "mph", "ms", "kn"] as const satisfies readonly WindUnit[];
export const PRECIPITATION_UNITS = ["mm", "inch"] as const satisfies readonly PrecipitationUnit[];
export const PRESSURE_UNITS = ["hpa", "inhg"] as const satisfies readonly PressureUnit[];
export const DISTANCE_UNITS = ["km", "mi"] as const satisfies readonly DistanceUnit[];

/** Short symbols shown after a value. */
export const UNIT_SYMBOLS = {
  celsius: "°C",
  fahrenheit: "°F",
  kmh: "km/h",
  mph: "mph",
  ms: "m/s",
  kn: "kn",
  mm: "mm",
  inch: "in",
  hpa: "hPa",
  inhg: "inHg",
  km: "km",
  mi: "mi",
} as const satisfies Record<
  TemperatureUnit | WindUnit | PrecipitationUnit | PressureUnit | DistanceUnit,
  string
>;

/** Sentence-case names for settings controls. */
export const UNIT_NAMES = {
  celsius: "Celsius",
  fahrenheit: "Fahrenheit",
  kmh: "km/h",
  mph: "mph",
  ms: "m/s",
  kn: "Knots",
  mm: "Millimetres",
  inch: "Inches",
  hpa: "hPa",
  inhg: "inHg",
  km: "Kilometres",
  mi: "Miles",
} as const satisfies Record<keyof typeof UNIT_SYMBOLS, string>;

const KM_PER_MILE = 1.609344;
const KMH_PER_KNOT = 1.852;
const MM_PER_INCH = 25.4;
const INHG_PER_HPA = 0.029529983071445;
const METRES_PER_MILE = 1609.344;

function map(value: number | null, fn: (v: number) => number): number | null {
  return value === null || !Number.isFinite(value) ? null : fn(value);
}

export function convertTemperature(celsius: number, unit: TemperatureUnit): number;
export function convertTemperature(celsius: number | null, unit: TemperatureUnit): number | null;
export function convertTemperature(celsius: number | null, unit: TemperatureUnit): number | null {
  return map(celsius, (c) => (unit === "fahrenheit" ? (c * 9) / 5 + 32 : c));
}

export function convertWind(kmh: number, unit: WindUnit): number;
export function convertWind(kmh: number | null, unit: WindUnit): number | null;
export function convertWind(kmh: number | null, unit: WindUnit): number | null {
  return map(kmh, (v) => {
    switch (unit) {
      case "kmh":
        return v;
      case "mph":
        return v / KM_PER_MILE;
      case "ms":
        return v / 3.6;
      case "kn":
        return v / KMH_PER_KNOT;
    }
  });
}

export function convertPrecipitation(mm: number, unit: PrecipitationUnit): number;
export function convertPrecipitation(mm: number | null, unit: PrecipitationUnit): number | null;
export function convertPrecipitation(mm: number | null, unit: PrecipitationUnit): number | null {
  return map(mm, (v) => (unit === "inch" ? v / MM_PER_INCH : v));
}

export function convertPressure(hpa: number, unit: PressureUnit): number;
export function convertPressure(hpa: number | null, unit: PressureUnit): number | null;
export function convertPressure(hpa: number | null, unit: PressureUnit): number | null {
  return map(hpa, (v) => (unit === "inhg" ? v * INHG_PER_HPA : v));
}

/** Metres to kilometres or miles. */
export function convertDistance(metres: number, unit: DistanceUnit): number;
export function convertDistance(metres: number | null, unit: DistanceUnit): number | null;
export function convertDistance(metres: number | null, unit: DistanceUnit): number | null {
  return map(metres, (v) => (unit === "mi" ? v / METRES_PER_MILE : v / 1000));
}
