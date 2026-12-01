# API providers

Every external data source the app uses: what it supplies, its limits, and what the UI has to show. All findings were checked against the live endpoints and the providers' own documentation on 2026-12-01. Code lives in `src/services/`. Components reach it only through `src/services/weather/hooks.ts`.

## Summary

| Provider | Supplies | Key | Attribution the UI must show |
|---|---|---|---|
| Open-Meteo Forecast | current, 48 h hourly, 7/14-day daily, map grid | none | "Weather data by Open-Meteo.com" → https://open-meteo.com/ |
| Open-Meteo Air Quality | EAQI, US AQI, pollutants, UV, pollen (Europe) | none | same as above |
| Open-Meteo Historical (ERA5) | observed daily history | none | same as above |
| Open-Meteo Geocoding | place search | none | (GeoNames, CC BY 4.0; covered by the Open-Meteo credit) |
| RainViewer | radar tiles, past 2 h | none | "Weather data by RainViewer" → https://www.rainviewer.com/ |
| OpenWeatherMap (optional) | current conditions only, fallback | `VITE_OPENWEATHERMAP_API_KEY` | "Weather data provided by OpenWeather" → https://openweathermap.org/ |

Each bundle's `provenance.attribution` and `provenance.attributionUrl` hold the exact text and link. The UI renders them next to the data instead of hardcoding the strings.

## Open-Meteo

**Licence:** data is CC BY 4.0. The terms require "a link next to any location Open-Meteo data are displayed", for example `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>`. The underlying sources are national weather services, ECMWF, Copernicus (ERA5 and CAMS) and GeoNames. Open-Meteo's credit covers them.

**Free tier (non-commercial only):** under 10,000 calls per day, 5,000 per hour and 600 per minute, counted per IP. A multi-location request counts as several calls (see Map grid). Commercial use needs a paid plan. HTTP 429 maps to `rate-limit`.

**Time:** every forecast, air-quality, archive and map-grid request uses `timeformat=unixtime`, so instants arrive as epoch seconds and are converted to epoch ms. Forecast, air-quality and archive requests also use `timezone=auto`. The response then carries the IANA `timezone` and `utc_offset_seconds`. Daily boundaries use the fixed offset that applied at request time; the docs say DST changes inside the range are ignored. `DailyPoint.date` is therefore derived as `(time + utc_offset_seconds)` read as a UTC date, which matches the API's own day exactly. Render instants with `Intl` in `bundle.timezone`, never in the browser's zone.

**Nulls:** missing steps inside arrays are `null` and stay `null`. A null `weather_code` becomes condition family `unknown`.

### Forecast: `api.open-meteo.com/v1/forecast`

- `current`: 15-minutely. `current.time` can fall between hours, e.g. 22:15.
- `hourly` with `forecast_hours=48` starts at the current hour.
- `daily` with `forecast_days` = 7 or 14. **The API maximum is 16**; it answers 400 for anything above.
- Units are requested explicitly: °C, km/h, mm. Pressure is `pressure_msl` (hPa) and visibility is in metres.

### Map grid (multi-coordinate)

- One request with comma-separated `latitude`/`longitude` lists. The API returns an array in request order, or a bare object when only one point is requested. Both are handled.
- `useMapGrid` samples **at most 40** cell-centre points inside the bounds. The row/column split follows the box's aspect ratio, and boxes crossing the antimeridian are handled. Each sample carries the coordinates that were requested, not the model grid cell.
- Rate-limit cost: Open-Meteo counts each location as a call, so one grid refresh costs up to 40 of the 10,000 daily calls. This is why the grid has a 15-minute `staleTime` and only runs when the map layer is enabled.

### Air quality: `air-quality-api.open-meteo.com/v1/air-quality`

- Current values: `european_aqi`, `us_aqi`, `pm2_5`, `pm10`, `carbon_monoxide`, `nitrogen_dioxide`, `ozone`, `sulphur_dioxide` (all µg/m³) and `uv_index`. The hourly trend (`european_aqi`, `us_aqi`, `pm2_5`, `pm10`) covers 48 h from the current hour.
- Source: CAMS European (11 km) and CAMS global (45 km). The two domains are not coupled.
- **Pollen is Europe-only**: CAMS European domain, in season, 4-day horizon. Outside Europe every pollen variable is `null`; New York was checked. A covered location out of season returns `0`; London in December was checked. All six null → `AirQualityBundle.pollen = null`, so the UI should say "pollen data not available for this region". All zeros is a real reading.
- AQI categories (`src/services/weather/normalization/aqi.ts`):
  - **European AQI** (EEA bands revised in 2024): 0–20 Good, 20–40 Fair, 40–60 Moderate, 60–80 Poor, 80–100 Very poor, above 100 Extremely poor. `scaleMax` is 100.
  - **US AQI** (EPA): 0–50 Good, 51–100 Moderate, 101–150 Unhealthy for sensitive groups, 151–200 Unhealthy, 201–300 Very unhealthy, 301–500 Hazardous. Values above 500 stay Hazardous. `scaleMax` is 500.
  - `aqiCategory(standard, value)` returns `{ label, level }` with `level` 0–5 for grey-level shading.

### Historical: `archive-api.open-meteo.com/v1/archive`

- Requested with `models=era5`. The default "best match" blends in ECMWF IFS data up to the current day, including forecast hours for today. That would break `HistoryBundle.kind: "observed"`.
- **Lag:** the docs say ERA5 updates "daily with 5 days delay". Measured on 2026-12-01 at about 11:00 UTC: the newest ERA5 hour was 2026-11-25T23:00Z, but the daily max/min for 11-25 were still null, and 11-24 was the newest complete day. `ARCHIVE_LAG_DAYS = 7` is the value that gives complete days in every timezone. `latestArchiveDate(timezone)` returns "today at the location minus 7".
- `useHistory` clamps `endDate` to that date and returns the clamped range in the bundle. A range that lies entirely after it fails with kind `not-found`. The archive starts at 1940-01-01.

### Geocoding: `geocoding-api.open-meteo.com/v1/search`

- When nothing matches, the `results` key is missing; it is not an empty array. The service returns `[]`, which the UI shows as "no matches", not as an error.
- Queries under 2 characters are not sent.
- `GeoLocation.id` is `geonames:<GeoNames id>`. The data comes from GeoNames (CC BY 4.0).

## RainViewer: `api.rainviewer.com/public/weather-maps.json`

- **Terms:** free, for personal, educational and small community use only. No key, no SLA, and no published rate limit, but "cache aggressively". Abuse can get an IP blocked. Attribution is mandatory: "Weather data by RainViewer" with a link to https://www.rainviewer.com/.
- **Request budget in the app:** radar starts paused on the latest frame. Only the shown frame's layer is visible (plus the next one while playing), because MapLibre fetches tiles for every visible layer, even at opacity 0. A first playback loop costs about one screenful of tiles per frame (roughly 240 at desktop size); later loops are served from MapLibre's tile cache. A rate-limited tile comes back as HTTP 429 without CORS headers, so the browser reports a CORS error; the map then pauses playback and says RainViewer may be limiting requests.
- **Frames:** past 2 hours, one every 10 minutes. `nowcast` is currently empty and is not used. RainViewer documents a frame's `time` as when the frame was generated (UTC), which is the closest value it provides to the scan time.
- **Tile URL:** `{host}{path}/{size}/{z}/{x}/{y}/{color}/{smooth}_{snow}.png`. The app uses size **256** (`RadarBundle.tileSize`), colour scheme **2**, and options `1_0` (smoothed, no separate snow palette).
- **Max zoom 7.** From zoom 8 up, the server returns a grey "Zoom Level Not Supported" placeholder tile (checked live). Set the MapLibre raster source `maxzoom: 7` so the map scales up zoom-7 tiles instead of requesting placeholders.
- **No monochrome scheme.** The colour-schemes page lists only scheme 2, "Universal Blue". Requests for schemes 0 (the old black-and-white one), 1, 4 and 8 all return byte-identical scheme-2 tiles. For the greyscale UI, desaturate the radar layer in MapLibre with `raster-saturation: -1` (adjust `raster-contrast` to taste).

## OpenWeatherMap (optional fallback): `api.openweathermap.org/data/2.5/weather`

- Enabled only when `VITE_OPENWEATHERMAP_API_KEY` is a non-empty string. Without it, Open-Meteo failures reach the UI as they are.
- Requested with `lat`, `lon` and `units=metric`. Wind arrives in m/s and is converted to km/h.
- **What it cannot supply:** `hourly` and `daily` are always `[]`. `uvIndex` is `null`. `unsupported` lists `uvIndex` and every field that exists only on hourly or daily points (sunrise, temperatureMax and so on). Keys shared with `CurrentConditions` are not listed because the current values are supplied.
- `rain.1h` / `snow.1h` are only present when that precipitation happened, according to OWM's docs. When they are absent, precipitation is a reported `0`, not missing data.
- OWM gives only a UTC offset, not a zone. The bundle uses the place's IANA zone when the `GeoLocation` has one, otherwise an offset zone such as `"+02:00"` (valid for `Intl.DateTimeFormat`).
- Condition ids map to families in `normalization/owm.ts`. Squalls (771) and tornado (781) map to `unknown`, because no family fits them honestly.
- **Licence:** ODbL / CC BY-SA, with visible attribution to OpenWeather required. **Free tier:** 60 calls per minute and 1,000,000 per month. HTTP 401/403 (bad key) maps to `unavailable`.

## Fallback and provenance

`providerRegistry.getForecast` asks Open-Meteo first. It falls back to OpenWeatherMap only when Open-Meteo fails with `network`, `timeout`, `rate-limit` or `unavailable`, and only when a key is configured. It never falls back on `not-found` or `invalid-response`, or after the query was cancelled. A fallback bundle has `isFallback: true` and OpenWeather provenance. The UI should say that only current conditions are available and show OpenWeather's attribution. If the fallback also fails, the original Open-Meteo error is thrown. Data from two providers is never merged into one bundle.

## Errors

`src/services/http.ts` turns every failure into a `WeatherServiceError`:

| Cause | `kind` |
|---|---|
| fetch rejected (offline, DNS, CORS) | `network` |
| no answer within 10 s (`AbortSignal.timeout`, combined with TanStack's signal via `AbortSignal.any`) | `timeout` |
| HTTP 429 | `rate-limit` |
| HTTP 404, history range not available yet | `not-found` |
| HTTP 400, body not JSON, Zod schema mismatch | `invalid-response` |
| HTTP 5xx, 401/403 and other statuses | `unavailable` |

TanStack cancellation is passed through unchanged, not wrapped. Hooks retry `network`, `rate-limit` and `unavailable` up to twice and never retry `timeout`, `not-found` or `invalid-response`. `AbortSignal.any` needs Chrome 116, Firefox 124 or Safari 17.4 or later.

## Caching (`hooks.ts`, `STALE_TIME`)

| Data | staleTime | Keeps previous data while refetching? |
|---|---|---|
| forecast | 10 min | only for the same place (e.g. 7 → 14 days); a new place shows loading, never the old city's data |
| air quality | 30 min | no |
| history | 24 h | only for the same place (a new date range) |
| geocoding | 1 day | yes, while typing (cleared below 2 characters) |
| radar | 5 min, refetch every 5 min | n/a (single key) |
| map grid | 15 min | yes; samples carry their own coordinates |

Query keys round coordinates to 2 decimals (about 1 km), and requests use the rounded coordinates too, so the same place shares one cache entry.

## Considered and excluded

- **AirNow (US EPA):** needs a registered key, covers only the US and Canada, and duplicates what Open-Meteo already returns as `us_aqi`, a US EPA index computed worldwide from CAMS. Not used.
- **Weather alerts:** none of the keyless providers above supplies official warnings, so there is no alerts model and the app shows no alerts. Adding them would need a per-region source such as NWS `api.weather.gov` (US only) or MeteoAlarm (Europe), or a keyed provider, each with its own model and attribution.

## Keys in the browser

`VITE_*` variables are inlined into the JavaScript bundle at build time and anyone can read them from the shipped app. `VITE_OPENWEATHERMAP_API_KEY` is a public client key, not a secret. Restrict or rotate it in the OpenWeatherMap dashboard, and never put a secret in a `VITE_*` variable. The CRA-era OpenWeatherMap key that was committed to git history should be treated as exposed and rotated.
