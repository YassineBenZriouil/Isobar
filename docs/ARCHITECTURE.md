# Architecture

Isobar is a client-only React weather application. There is no backend: the browser talks to keyless public APIs directly. This document describes the contracts between the parts of the codebase as they are implemented. If you change a contract here, change the code that implements it in the same commit, and the other way round.

Provider details (endpoints, limits, attribution, caching) are in [API-PROVIDERS.md](API-PROVIDERS.md).

## Stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) | Typed provider boundaries; no `.js` app modules |
| Build | Vite 8 | Replaced Create React App (unmaintained) |
| UI | React 19 | |
| Routing | React Router 8 (`react-router`) | Seven pages, real URLs, back button works |
| Styling | Tailwind CSS 4 + YBZ Design System tokens | `vendor/YBZ-Design-System` (submodule) is the visual spec |
| Data | TanStack Query 5 | Caching, deduplication, background refresh, cached data while offline |
| Validation | Zod 4 | Every external response is parsed at the provider boundary; persisted state is parsed on load |
| Charts | Recharts 3 | Hourly, AQI trend, history and comparison charts |
| Maps | MapLibre GL 6 | OpenFreeMap vector base map recoloured to YBZ greys, radar raster overlay, grid overlays |
| Icons | Lucide React | Outline icons, `currentColor` |
| Dates | `Intl.DateTimeFormat` | Formatting in the location's time zone; no date library needed |
| Tests | Vitest + Testing Library (jsdom) | |

Not used, on purpose: shadcn/ui (YBZ ships its own component recipes), a global state library (three small persisted stores are enough), a backend proxy (all required providers are keyless).

Build: `vite.config.ts` injects `__APP_VERSION__` from `package.json` and splits `node_modules` into three cached chunks with Vite 8's `build.rolldownOptions.output.codeSplitting.groups`: `maplibre` (loaded only with the map page), `charts` (Recharts and its d3 / Redux dependencies) and `vendor` (everything else). `chunkSizeWarningLimit` is 1100 kB, just above the MapLibre chunk.

## Directory layout

```text
src/
  main.tsx                     entry: styles, AppProviders, RouterProvider
  vite-env.d.ts                env and __APP_VERSION__ typings
  app/
    providers/                 AppProviders (QueryClient, theme sync), queryClient.ts (defaults, retry)
    router/                    routes.ts (the registry), router.tsx (route objects + 404)
    layouts/                   AppShell
  components/
    brand/                     IsobarMark, IsobarLogo (the product mark and lockup, currentColor)
    ui/                        YBZ recipes: Card, Button, GhostButton, DangerButton, IconButton, SegmentedControl, Toggle,
                               Badge, Divider, Input, TextField, Select, Skeleton, LoadingNotice, EmptyState,
                               ErrorState, Meter, DataRow, DisplayValue, Dialog, StaleNotice, SourceNote
    layout/                    Page, Sidebar, TabBar, TopBar, ThemeToggle, SkipLink, NotFound, RouteFallback
    weather/                   ConditionIcon, WindDirection
    reactbits/                 Threads (ported React Bits WebGL component; the signature motion, see brand.md)
    charts/                    ChartFrame, ChartTooltipContent, SeriesMarker, series styles, Recharts prop helpers
  features/
    current-weather/           TodayPage, current conditions, useNow
    forecasts/                 HourlyForecast, DailyForecast, StatGrid, forecast maths shared with Today and insights
    insights/                  InsightsCard, rule-based insights
    air-quality/               AirQualityPage, AirQualitySummaryCard
    history/                   HistoryPage, forecast-vs-last-year comparison
    locations/                 LocationSearch, UseMyLocationButton, PlacesPage (saved, favourites, recents, compare), search shortcut
    weather-map/               WeatherMapPage (MapLibre), map style recolouring, radar, grid features
    settings/                  SettingsPage
    about/                     AboutPage (what Isobar shows, data sources, limits, privacy, version)
  services/
    http.ts                    fetchJson: timeout, error-kind mapping, Zod parse
    weather/
      models/                  normalised types and WeatherServiceError (the UI's only view of weather data)
      providers/               one adapter per provider; Zod schemas live with their adapter
      normalization/           WMO / OWM code → condition, AQI bands, time helpers
      providerRegistry.ts      primary + fallback forecast providers
      hooks.ts                 TanStack Query hooks (the UI's entry point to data)
      __fixtures__/            recorded provider responses and fetch stubs for tests
    geocoding/                 place search
  stores/                      preferences, locations, theme (localStorage-backed)
  lib/                         units, format, storage, cn, queryCopy (error and stale copy), useOnline, pageMeta
  styles/index.css             Tailwind + YBZ token imports, base styles
  test/setup.ts                jest-dom matchers, <dialog> polyfill
```

## Ownership

Work is split by folder so parallel agents never edit the same file. Each feature folder has an `index.ts` that exports its public components and any helpers other features use; other folders import a feature through that file only.

| Owner | Files |
|---|---|
| Foundation | `src/stores/`, `src/lib/`, `src/components/ui/`, `src/components/weather/`, `src/components/charts/`, `src/styles/`, `src/test/`, config files |
| Shell | `src/app/`, `src/components/layout/`, `src/components/brand/`, `src/features/settings/`, `src/features/about/`, `index.html`, `public/` |
| Data layer | `src/services/`, `docs/API-PROVIDERS.md` |
| Current + forecasts | `src/features/current-weather/`, `src/features/forecasts/`, `src/features/insights/`, `src/components/reactbits/` |
| Environment | `src/features/air-quality/`, `src/features/history/` |
| Locations + map | `src/features/locations/`, `src/features/weather-map/` |
| Docs | `README.md`, `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/brand.md` |

## Data flow

```text
component ──> hooks.ts (TanStack Query) ──> providerRegistry / provider adapter ──> http.fetchJson ──> fetch
                                                        │
                                       Zod parse + normalise into models/
```

- Components never call `fetch` and never import a provider adapter. They call the hooks.
- Adapters return normalised models or throw `WeatherServiceError` (see `models/index.ts`). Raw provider errors never reach the UI.
- Canonical units: °C, km/h, mm, hPa (mean sea level), metres, percent, µg/m³, seconds. Conversion to the user's units happens only at render time (`src/lib/units.ts`, `src/lib/format.ts`).
- Every instant is epoch milliseconds (UTC). Render it in the location's IANA zone (`bundle.timezone`), never the browser's.
- Missing data is `null`, never 0 and never a guess. A measured 0 is a real 0. Formatters render `null` as an em dash with the accessible text "not available".
- Every bundle carries `Provenance` (provider, product, `fetchedAt`, attribution text and URL). The UI shows it next to the data with `SourceNote`.
- Fallback: forecasts go to Open-Meteo. If that fails with `network`, `timeout`, `rate-limit` or `unavailable`, an OpenWeatherMap key is configured and the request was not cancelled, the registry asks OpenWeatherMap for current conditions and returns a bundle with `isFallback: true`, empty `hourly` and `daily`, and an `unsupported` list. If the fallback also fails, the Open-Meteo error is thrown. Data from two providers is never merged into one bundle. Air quality, history, geocoding, radar and grid have no fallback.

## Contracts

### Data hooks (`src/services/weather/hooks.ts`, owned by the data layer)

| Hook | Returns | Notes |
|---|---|---|
| `useForecast(location, { days })` | `UseQueryResult<ForecastBundle, WeatherServiceError>` | `days: ForecastDays` (7 or 14); 48 hourly points; keeps previous data only for the same place |
| `useAirQuality(location)` | `UseQueryResult<AirQualityBundle, WeatherServiceError>` | current values, 48 h AQI trend, pollen (`null` outside Europe) |
| `useHistory(location, { startDate, endDate })` | `UseQueryResult<HistoryBundle, WeatherServiceError>` | local `YYYY-MM-DD` dates; ERA5; end date clamped to `latestArchiveDate(timezone)`; a range wholly after it fails with `not-found` |
| `useLocationSearch(query)` | `UseQueryResult<GeoLocation[], WeatherServiceError>` | disabled below `MIN_SEARCH_LENGTH` (2) characters; `[]` means no matches |
| `useRadarFrames()` | `UseQueryResult<RadarBundle, WeatherServiceError>` | refetched every 5 minutes while mounted |
| `useMapGrid(bounds, enabled)` | `UseQueryResult<GridBundle, WeatherServiceError>` | `bounds: MapBounds \| null`; up to 40 points in one request |

`location` is a `GeoLocation | null`; the query is skipped (`skipToken`) while it is `null`. Query keys and requests round coordinates to 2 decimals so the same place dedupes.

`hooks.ts` also exports `STALE_TIME`, `weatherKeys`, `roundCoordinate`, `ARCHIVE_LAG_DAYS` (7), `ARCHIVE_FIRST_DATE` (`1940-01-01`), `latestArchiveDate`, `aqiCategory`, `MIN_SEARCH_LENGTH` and the `ForecastDays` type.

### HTTP (`src/services/http.ts`, owned by the data layer)

`fetchJson(url, schema, provider, { signal, timeoutMs })` does a GET with a 10 s timeout (`AbortSignal.timeout`, combined with TanStack's signal through `AbortSignal.any`), maps failures to `WeatherServiceError` kinds and parses the body with the Zod schema. Cancellation by the caller's signal is rethrown unchanged. Also exported: `parseResponse`, `kindForStatus`, `buildUrl`, `DEFAULT_TIMEOUT_MS`.

### Stores (`src/stores/`, owned by the foundation)

All three are `useSyncExternalStore` stores built on `createPersistedStore` (`src/lib/storage.ts`). Storage access never throws, stored values are parsed with Zod and fall back to defaults (field by field for preferences, entry by entry for place lists), and changes in another tab are picked up through the `storage` event. Import from `@/stores`.

`usePreferences()` → `{ preferences, setPreference(key, value) }`, persisted as JSON under `localStorage["weather.preferences"]`:

| Key | Values | Default |
|---|---|---|
| `temperatureUnit` | `"celsius" \| "fahrenheit"` | from locale region: US fahrenheit, otherwise celsius |
| `windUnit` | `"kmh" \| "mph" \| "ms" \| "kn"` | US and GB mph, otherwise km/h |
| `precipitationUnit` | `"mm" \| "inch"` | US inch, otherwise mm |
| `pressureUnit` | `"hpa" \| "inhg"` | US inHg, otherwise hPa |
| `distanceUnit` | `"km" \| "mi"` | US and GB miles, otherwise km |
| `timeFormat` | `"auto" \| "12h" \| "24h"` | `"auto"` |
| `forecastDays` | `7 \| 14` | `7` |

`useTheme()` → `{ theme, effectiveTheme, setTheme, toggleTheme }`, persisted as the raw string `dark` / `light` / `auto` under `localStorage["theme"]` (not JSON, because the pre-paint script reads it). The default is `dark`. A `?theme=dark|light|auto` URL parameter wins over the stored value, read the same way as the pre-paint script; it is not persisted on load. An explicit change is stored and, when the URL has the parameter, written back to it. `startThemeSync()` (called once by `AppProviders`) toggles the `.light` class on `<html>`, follows the OS while the theme is `auto`, and updates `<meta name="theme-color">`.

`useLocations()` → persisted as JSON under `localStorage["weather.locations"]`:

```ts
{
  active: GeoLocation;              // DEFAULT_LOCATION (London) on first run
  saved: SavedLocation[];           // SavedLocation = GeoLocation & { favorite: boolean; savedAt: number }
  recents: GeoLocation[];           // most recent first, deduplicated, max MAX_RECENTS (8)
  setActive(location: GeoLocation): void;   // also pushes to recents
  save(location: GeoLocation): void;        // no-op if already saved
  remove(id: string): void;
  toggleFavorite(id: string): void;
  isSaved(id: string): boolean;
  clearRecents(): void;
}
```

`GeoLocation.id` is `geonames:<id>` for searched places and `geo:<lat>,<lon>` for device location.

### Units and formatting (`src/lib/units.ts`, `src/lib/format.ts`, owned by the foundation)

All take canonical values and accept `null`.

- `units.ts`: `convertTemperature`, `convertWind`, `convertPrecipitation`, `convertPressure`, `convertDistance` (numbers, for charts), the unit types and lists (`TEMPERATURE_UNITS` and so on), `UNIT_SYMBOLS`, `UNIT_NAMES`.
- `format.ts`: `formatNumber`, `formatTemperature(celsius, prefs, { withUnit? })`, `formatWind`, `formatPrecipitation`, `formatPressure`, `formatDistance`, `formatPercent`, `formatCompassDirection`, `formatCompassName`, `formatTime(epochMs, timezone, prefs)`, `formatHour`, `formatDay(epochMs, timezone, { weekday?, withDate? })`, `formatDate(epochMs, timezone)`, `formatShortDate(epochMs, timezone)` ("24 Nov"), `formatCoordinates(lat, lon)` ("51.51° N, 0.13° W"), `formatDuration(seconds)`, plus `NOT_AVAILABLE` (em dash), `NOT_AVAILABLE_TEXT` and `accessibleText(display)`. On a 24-hour clock times are zero-padded ("06:33", "00:00") and axis hours read "06"; on a 12-hour clock they read "6:33 AM" and "6 AM". `auto` follows the locale's hour cycle.

### Routes (`src/app/router/routes.ts`, owned by the shell)

`APP_ROUTES` is the one registry. Its order drives the route table, the desktop sidebar (all entries) and the phone tab bar (the first `TAB_BAR_SLOTS` = 5). On phones, Settings is reached from an icon button in the top bar and About from the "About Isobar" link row on Settings. Unknown paths render `NotFound`. Today is imported eagerly and stays in the main chunk; Air, Map, History, Places, Settings and About are `lazy` and render inside `Suspense` with `RouteFallback`. `AppShell` sets the document title (`documentTitleFor`, e.g. "Air quality · Isobar"; `APP_NAME` is "Isobar") and resets scroll on every page switch.

| Path | Label | Icon (Lucide) | Page component | `Page` width |
|---|---|---|---|---|
| `/` | Today | `Sun` | `TodayPage` from `@/features/current-weather` | `dashboard` |
| `/air` | Air | `Wind` | `AirQualityPage` from `@/features/air-quality` | `dashboard` |
| `/map` | Map | `Map` | `WeatherMapPage` from `@/features/weather-map` | `full` |
| `/history` | History | `History` | `HistoryPage` from `@/features/history` | `dashboard` |
| `/places` | Places | `MapPin` | `PlacesPage` from `@/features/locations` | `dashboard` |
| `/settings` | Settings | `Settings` | `SettingsPage` from `@/features/settings` | `wide` |
| `/about` | About | `Info` | `AboutPage` from `@/features/about` | `wide` |

`Page` (`@/components/layout`) is the content panel every route renders into: `title` (the h1), optional `meta` line and `actions`, and `width`: `panel` (400px), `wide` (560px), `dashboard` (up to 1160px, the default) or `full`. Air and History build their meta line with `usePageMeta(location, timezone, fetchedAt)` from `@/lib/pageMeta` ("Region, Country · 14:05 local time · Updated 14:02"); `placeMeta` falls back to coordinates for a place with no region or country.

Destructive actions use `DangerButton` and confirm in a `Dialog` with `role="alertdialog"`; the Cancel button carries `data-autofocus`, which `Dialog` focuses when it opens.

### Cross-feature components

| Export | From | Used by |
|---|---|---|
| `LocationSearch` | `@/features/locations` | AppShell top bar (the only search field; "Add a place" on Places focuses it with `focusSearch()` from `features/locations/shortcuts.ts`) |
| `UseMyLocationButton` | `@/features/locations` | AppShell top bar, PlacesPage |
| `AirQualitySummaryCard` | `@/features/air-quality` | TodayPage |
| `HourlyForecast`, `DailyForecast` | `@/features/forecasts` | TodayPage |
| `StatGrid`, `uvCategory` | `@/features/forecasts` | ConditionDetailsCard |
| `finite`, `localDateKey`, `uvCategory`, `UV_ELEVATED_THRESHOLD`, `withCurrentHour` | `@/features/forecasts` | insights rules |
| `InsightsCard` | `@/features/insights` | TodayPage |
| `ConditionIcon`, `WindDirection` | `@/components/weather` | Today, forecasts, Places comparison |
| `IsobarMark`, `IsobarLogo` | `@/components/brand` | Sidebar title (compact mark at 16px), About page (lockup) |

### Brand

`IsobarMark` draws the mark in `currentColor` on the 24 grid: `variant` `full` (three loops, 1.5 stroke, 24px and up) or `compact` (two loops, 1.75 stroke and a centre dot, 16–23px); the default picks by `size`. With `title` it is `role="img"` named by its `<title>`, otherwise `aria-hidden`. `IsobarLogo` is the mark plus the lowercase wordmark "isobar" as real text (weight 600, display tracking), sized in em by its type-role class. The standalone `public/favicon.svg` repeats the compact paths and swaps its stroke between `#1d1d1f` and `#ffffff` with an inner `prefers-color-scheme` query; `public/apple-touch-icon.png`, `public/icon-512.png` and `public/manifest.webmanifest` complete the icon set. Construction and usage rules are in [brand.md](brand.md).

## Error handling

`http.ts` turns every failure into a `WeatherServiceError` with a `kind`: `network`, `timeout`, `rate-limit`, `not-found`, `invalid-response` or `unavailable` (the status mapping is in [API-PROVIDERS.md](API-PROVIDERS.md#errors)).

Retry policy: the QueryClient defaults (`shouldRetry` in `src/app/providers/queryClient.ts`) and the data hooks (`retryTransient` in `hooks.ts`) retry a failed query up to twice, except `not-found` and `invalid-response`, which will not change on a retry, and `timeout`, because each attempt has already waited the full 10 s. Other defaults: `staleTime` 5 minutes (each hook sets its own, see `STALE_TIME`), `gcTime` 24 hours, refetch on window focus.

UI copy says what happened, then what to do, and never blames the user:

- Every page uses `describeQueryError(error, subject, online)` from `@/lib/queryCopy`: one message per kind for a subject such as "the forecast" or "air quality data", and a separate message when the browser is offline and nothing is cached. `online` comes from `useOnline()` in `@/lib/useOnline`.
- Errors render through `ErrorState` with a retry button. A failed query that still has data keeps showing it with a `StaleNotice`.

## Offline and stale data

- The QueryClient uses `networkMode: "offlineFirst"`: cached data is served while offline, a query tries the network once, then pauses until the browser is back online. Cached data is kept for 24 hours (`gcTime`), in memory only; nothing is persisted across reloads.
- When data is shown but is not fresh, `StaleNotice` says so: "Showing data from 14:05 — offline" or "— couldn't refresh", with the time in the location's zone. Pages derive the reason with `staleReason({ online, isError, hasData })` from `@/lib/queryCopy` (offline → `offline`, refetch error → `refresh-failed`).
- Switching places never shows the old place's numbers: forecast and history keep previous data only for the same place.

## Map rendering

- `WeatherMapPage` is lazy-loaded, so MapLibre stays in the separate `maplibre` chunk. It calls `setWorkerUrl` with the worker file imported through `maplibre-gl/dist/maplibre-gl-worker.mjs?url`, because Vite's dependency pre-bundling moves the module the worker is normally resolved against. Without WebGL the page shows an explanation instead of the map.
- Base map: OpenFreeMap's Positron style (`BASE_STYLE_URL`). `mapStyle.ts` recolours every layer at runtime from YBZ tokens read with `getComputedStyle(document.documentElement)` (`PALETTE_TOKENS`). The same pure function runs when the style first loads and again when the theme changes (`setStyle` with `diff: true`), so tiles are not reloaded.
- Radar: one raster source and layer per RainViewer frame (`wx-radar-<time>`), created when first shown, with source `maxzoom` 7, `raster-saturation: -1` (greyscale) and 0.7 opacity. Playback steps every 700 ms, wraps to the oldest frame, and does not autoplay when reduced motion is requested.
- Grid layers (temperature, wind, cloud cover, precipitation): `useMapGrid` samples up to 40 points in the visible bounds in one Open-Meteo request, only while a grid layer is selected. Points become GeoJSON features with preformatted labels; wind is drawn as rotated arrows, cloud and precipitation as circles. A values list is the text alternative.
- All app-added sources and layers use the `wx-` prefix. Clicking the map offers "Show weather here", which makes the point the active place.
- Attribution: the MapLibre attribution control shows OpenFreeMap and OpenStreetMap credits and the radar source's RainViewer credit; `SourceNote` shows the provenance of the radar or grid data below the map.

## Design rules that affect code

- All colours, sizes, radii and durations come from YBZ tokens: Tailwind utilities from `vendor/YBZ-Design-System/dist/tailwind/theme.css`, or `--c-*` / `--ybz-*` variables. No hex in product code, and no `dark:` variants: the `.light` class on `<html>` swaps every token.
- Hex values in product code exist in two places only, both mirroring the theme background for `<meta name="theme-color">` before and after React loads: the pre-paint script in `index.html` and `THEME_COLOR` in `src/stores/theme.ts`. The static brand files in `public/` (the favicon's black and white strokes, the manifest's page colour) are the only other hex, because they render outside the app's CSS.
- JavaScript reads token values in three places only: the map palette (`getComputedStyle`, above), the Threads line colour behind the Today current-conditions card (`--c-text-1`, re-read when the theme changes, because WebGL cannot read CSS variables) and the pre-paint script, which sets the theme class before first paint so there is no flash.
- SVG presentation attributes cannot read CSS variables. Charts draw with `stroke="currentColor"` and take their grey from a Tailwind text-colour class.
- Charts use `@/components/charts`: `SERIES_STYLES` encodes up to four series by grey level, stroke style and marker shape, never hue; `seriesLineProps`, `xAxisProps`, `yAxisProps`, `gridProps` and `chartTooltipProps` give token-styled Recharts props; `ChartFrame` wraps a chart: it clones the chart with `accessibilityLayer={false}` (Recharts' keyboard layer would make the SVG a focusable `role="application"` named by its tick labels), hides the drawing from assistive tech, and names the `<figure>` by its visually hidden caption, the `summary` prop.
- Weather is shown without hue: temperature by numbers and line position, precipitation by bar length or circle size, AQI categories by grey level.

## Testing

- Vitest with jsdom by default (`vite.config.ts`), globals on, CSS disabled, `vendor/` excluded. `src/test/setup.ts` adds the jest-dom matchers and a minimal `<dialog>` polyfill.
- Service tests that need no DOM run in the node environment with a `// @vitest-environment node` comment on the first line (`http`, geocoding, normalisation, provider and registry tests).
- Provider tests use recorded responses in `src/services/weather/__fixtures__/responses.ts` and `stubFetch` / `stubHangingFetch` from `mockFetch.ts`. Feature tests have their own helpers (`features/forecasts/testing/makeForecast.ts`, `features/locations/testUtils.tsx`).
- Tests sit next to the code they cover as `*.test.ts` / `*.test.tsx`.
