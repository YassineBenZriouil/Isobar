/**
 * Normalised application models. The UI depends on these types only, never on a
 * provider's response format. Providers map their responses into these shapes.
 *
 * Canonical units (conversion to the user's units happens at render time, in src/lib/units.ts):
 *   temperature °C · wind km/h · precipitation mm · pressure hPa (mean sea level)
 *   visibility metres · humidity, cloud cover, probability percent (0–100)
 *   pollutant concentrations µg/m³ · pollen grains/m³ · durations seconds
 *
 * Time: every instant is epoch milliseconds (UTC). Render it in the location's IANA
 * `timezone` (see ForecastBundle.timezone), never in the browser's zone.
 *
 * Missing data is `null`, never 0 and never a guess. A measured 0 is a real 0.
 */

export type ProviderId = "open-meteo" | "openweathermap" | "rainviewer" | "openfreemap";

/** Where a piece of data came from. Every bundle carries one; mixed data carries one per part. */
export interface Provenance {
  provider: ProviderId;
  /** Human-readable product name, e.g. "Open-Meteo Forecast API", "ERA5 reanalysis". */
  product: string;
  /** When the app received it (epoch ms). Used for staleness. */
  fetchedAt: number;
  /** Attribution text the UI must show near the data (licence requirement). */
  attribution: string;
  attributionUrl: string;
}

export interface GeoLocation {
  /** Stable id: provider id for searched places, `geo:<lat>,<lon>` for device location. */
  id: string;
  name: string;
  /** Region / state, when known. */
  admin1: string | null;
  country: string | null;
  countryCode: string | null;
  latitude: number;
  longitude: number;
  /** IANA zone when the geocoder supplies it; forecast responses always supply one. */
  timezone: string | null;
  source: "search" | "device";
}

/**
 * Condition families, derived from WMO weather interpretation codes (Open-Meteo) or
 * OpenWeatherMap condition ids. Icons and copy key off this, not off provider text.
 */
export type ConditionFamily =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "freezing-rain"
  | "snow"
  | "showers"
  | "snow-showers"
  | "thunderstorm"
  | "unknown";

export interface WeatherCondition {
  family: ConditionFamily;
  /** Sentence-case description, e.g. "Light drizzle". */
  description: string;
  /** Raw provider code, kept for provenance/debugging. */
  code: number | null;
  isDay: boolean;
}

export interface CurrentConditions {
  time: number;
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  pressure: number | null;
  visibility: number | null;
  windSpeed: number | null;
  /** Degrees, meteorological: direction the wind comes FROM, 0 = north. */
  windDirection: number | null;
  windGusts: number | null;
  cloudCover: number | null;
  uvIndex: number | null;
  precipitation: number | null;
  condition: WeatherCondition;
}

export interface HourlyPoint {
  time: number;
  temperature: number | null;
  apparentTemperature: number | null;
  precipitationProbability: number | null;
  precipitation: number | null;
  windSpeed: number | null;
  windGusts: number | null;
  windDirection: number | null;
  humidity: number | null;
  cloudCover: number | null;
  uvIndex: number | null;
  visibility: number | null;
  condition: WeatherCondition;
}

export interface DailyPoint {
  /** Local calendar date at the location, "YYYY-MM-DD". */
  date: string;
  /** Local midnight at the location, epoch ms. */
  time: number;
  temperatureMax: number | null;
  temperatureMin: number | null;
  apparentTemperatureMax: number | null;
  apparentTemperatureMin: number | null;
  precipitationProbabilityMax: number | null;
  precipitationSum: number | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  windDirectionDominant: number | null;
  uvIndexMax: number | null;
  sunrise: number | null;
  sunset: number | null;
  /** Seconds of daylight. */
  daylightDuration: number | null;
  condition: WeatherCondition;
}

export interface ForecastBundle {
  latitude: number;
  longitude: number;
  timezone: string;
  utcOffsetSeconds: number;
  current: CurrentConditions;
  /** Starts at the current hour. Up to 48 entries (fewer if the provider supplies fewer). */
  hourly: HourlyPoint[];
  /** Starts today (local). 7 or 14 entries depending on the request. */
  daily: DailyPoint[];
  provenance: Provenance;
  /** True when the primary provider failed and this came from a fallback. */
  isFallback: boolean;
  /** Fields the provider could not supply at all (so the UI can say "not available from <provider>"). */
  unsupported: ReadonlyArray<keyof CurrentConditions | keyof HourlyPoint | keyof DailyPoint>;
}

export type AqiStandard = "european" | "us";

export interface AqiReading {
  standard: AqiStandard;
  value: number | null;
  /** Category label from the standard's own table, e.g. "Fair" (EAQI) or "Moderate" (US EPA). */
  category: string | null;
  /** Upper bound of the scale used for meters (EAQI 100+, US AQI 500). */
  scaleMax: number;
}

export type PollutantId =
  | "pm2_5"
  | "pm10"
  | "carbon_monoxide"
  | "nitrogen_dioxide"
  | "ozone"
  | "sulphur_dioxide";

export type PollenId = "alder" | "birch" | "grass" | "mugwort" | "olive" | "ragweed";

export interface AirQualityHourlyPoint {
  time: number;
  europeanAqi: number | null;
  usAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
}

export interface AirQualityBundle {
  time: number;
  timezone: string;
  european: AqiReading;
  us: AqiReading;
  /** µg/m³ (carbon monoxide too). */
  pollutants: Record<PollutantId, number | null>;
  /**
   * grains/m³. `null` (the whole object) when the provider has no pollen coverage for
   * this location (Open-Meteo pollen is Europe-only, CAMS, in season).
   */
  pollen: Record<PollenId, number | null> | null;
  uvIndex: number | null;
  /** Next 48 hours, for the trend chart. */
  hourly: AirQualityHourlyPoint[];
  provenance: Provenance;
}

export interface HistoricalDay {
  date: string;
  time: number;
  temperatureMax: number | null;
  temperatureMin: number | null;
  temperatureMean: number | null;
  precipitationSum: number | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  condition: WeatherCondition;
}

export interface HistoryBundle {
  timezone: string;
  /** Inclusive local dates. */
  startDate: string;
  endDate: string;
  days: HistoricalDay[];
  /** "observed" = reanalysis of observations (archive), never forecast data. */
  kind: "observed";
  provenance: Provenance;
}

export interface RadarFrame {
  /** Epoch ms of the radar scan. */
  time: number;
  /** Tile URL template with {z}/{x}/{y}, ready for MapLibre. */
  tileUrl: string;
}

export interface RadarBundle {
  frames: RadarFrame[];
  /** Max zoom the provider serves radar tiles at. */
  maxZoom: number;
  /** Pixel size of each tile (MapLibre raster source `tileSize`). 256 when absent. */
  tileSize?: number;
  provenance: Provenance;
}

/** One sampled point for the map's temperature / wind / cloud layers. */
export interface GridSample {
  latitude: number;
  longitude: number;
  temperature: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  cloudCover: number | null;
  precipitation: number | null;
}

export interface GridBundle {
  time: number;
  samples: GridSample[];
  provenance: Provenance;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export type WeatherErrorKind =
  | "network"
  | "timeout"
  | "rate-limit"
  | "not-found"
  | "invalid-response"
  | "unavailable";

/** The only error type that crosses from the service layer into the UI. */
export class WeatherServiceError extends Error {
  readonly kind: WeatherErrorKind;
  readonly provider: ProviderId;

  constructor(kind: WeatherErrorKind, provider: ProviderId, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "WeatherServiceError";
    this.kind = kind;
    this.provider = provider;
  }
}
