# Architecture

Weather is a client-only React application. There is no backend: the browser talks to keyless public weather APIs directly. This document is the contract between the parts of the codebase. If you change a contract here, change the code that implements it in the same commit.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) | Typed provider boundaries; no `.js` app modules |
| Build | Vite | Replaced Create React App (unmaintained) |
| UI | React 19 | |
| Routing | React Router (`react-router`) | Six pages, real URLs, back button works |
| Styling | Tailwind CSS v4 + YBZ Design System tokens | `vendor/YBZ-Design-System` (submodule) is the visual spec |
| Data | TanStack Query | Caching, deduplication, background refresh, stale data while offline |
| Validation | Zod | Every external response is parsed at the provider boundary |
| Charts | Recharts | Temperature, precipitation, AQI and history charts |
| Maps | MapLibre GL | Vector base map restyled to YBZ greys, radar raster overlay |
| Icons | Lucide React | Outline icons, `currentColor` |
| Dates | date-fns + `Intl.DateTimeFormat` | Formatting in the *location's* timezone |
| Tests | Vitest + Testing Library (jsdom) | |

Not used, on purpose: shadcn/ui (YBZ ships its own component recipes; shadcn's Radix + CVA stack would duplicate them), a global state library (two small persisted stores are enough), a backend proxy (all chosen providers are keyless).

## Directory layout

```text
src/
  main.tsx                     entry: providers + router
  app/
    providers/                 QueryClient, preference/location store providers
    router/                    route registry (one list drives sidebar, tab bar and routes)
    layouts/                   AppShell
  components/
    ui/                        YBZ component recipes: Card, Button, GhostButton, SegmentedControl, ...
    layout/                    Sidebar, TabBar, PageHeader
    weather/                   ConditionIcon, WindDirection, shared weather atoms
    charts/                    chart primitives styled with tokens
  features/
    current-weather/           TodayPage, current conditions
    forecasts/                 hourly + daily forecast
    insights/                  rule-based insights derived from provider data
    air-quality/               AirQualityPage, AirQualitySummaryCard
    history/                   HistoryPage
    locations/                 LocationSearch, PlacesPage (saved, favourites, recents, compare), geolocation
    weather-map/               WeatherMapPage (MapLibre)
    settings/                  SettingsPage
  services/
    weather/
      models/                  normalised types (the UI's only view of weather data)
      providers/               one adapter per provider; Zod schemas live with their adapter
      normalization/           WMO / OWM code → ConditionFamily, AQI categories
      hooks.ts                 TanStack Query hooks (the UI's entry point to data)
    geocoding/                 place search
    http.ts                    fetch with timeout, error-kind mapping
  stores/                      preferences + locations (localStorage-backed)
  lib/                         units, formatting, storage
  styles/index.css             Tailwind + YBZ imports, base styles
  test/setup.ts
```

## Data flow

```text
component ──> hooks.ts (TanStack Query) ──> providerRegistry ──> provider adapter ──> fetch
                                                                     │
                                                  Zod parse + normalise into models/
```

- Components never call `fetch` and never import a provider adapter. They call the hooks.
- Provider adapters return normalised models or throw `WeatherServiceError` (see `models/index.ts`). Raw provider errors never reach the UI.
- Every bundle carries `Provenance`. The UI shows its attribution near the data.
- Fallback: forecast requests go to Open-Meteo; if it fails with `network`, `timeout`, `rate-limit` or `unavailable` and an OpenWeatherMap key is configured, the registry asks OpenWeatherMap for current conditions and marks the bundle `isFallback: true`. Data from two providers is never merged into one bundle without separate provenance.

## Contracts

### Data hooks (`src/services/weather/hooks.ts`, owned by the data layer)

| Hook | Returns | Notes |
|---|---|---|
| `useForecast(location, { days })` | `UseQueryResult<ForecastBundle, WeatherServiceError>` | `days` is 7 or 14; 48 hourly points |
| `useAirQuality(location)` | `UseQueryResult<AirQualityBundle, WeatherServiceError>` | |
| `useHistory(location, { startDate, endDate })` | `UseQueryResult<HistoryBundle, WeatherServiceError>` | local dates; ERA5 archive, end date clamped to `latestArchiveDate` (`ARCHIVE_LAG_DAYS` = 7) |
| `useLocationSearch(query)` | `UseQueryResult<GeoLocation[], WeatherServiceError>` | disabled below 2 characters |
| `useRadarFrames()` | `UseQueryResult<RadarBundle, WeatherServiceError>` | |
| `useMapGrid(bounds, enabled)` | `UseQueryResult<GridBundle, WeatherServiceError>` | samples a coarse grid in the bounds |

`location` is a `GeoLocation | null`; the query is disabled while it is `null`. Query keys round coordinates to 2 decimals so the same place dedupes.

### Stores (`src/stores/`, owned by the foundation)

`usePreferences()` → `{ preferences, setPreference(key, value) }`, persisted under `localStorage["weather.preferences"]`:

| Key | Values | Default |
|---|---|---|
| `temperatureUnit` | `"celsius" \| "fahrenheit"` | from locale (`en-US` → fahrenheit) |
| `windUnit` | `"kmh" \| "mph" \| "ms" \| "kn"` | from locale |
| `precipitationUnit` | `"mm" \| "inch"` | from locale |
| `pressureUnit` | `"hpa" \| "inhg"` | from locale |
| `distanceUnit` | `"km" \| "mi"` | from locale |
| `timeFormat` | `"auto" \| "12h" \| "24h"` | `"auto"` |
| `forecastDays` | `7 \| 14` | `7` |

The theme is separate: `localStorage["theme"]` (`dark` / `light` / `auto`), per the YBZ theme-switching pattern, via `useTheme()` → `{ theme, effectiveTheme, setTheme, toggleTheme }`.

`useLocations()` → persisted under `localStorage["weather.locations"]`:

```ts
{
  active: GeoLocation;              // defaults to London on first run
  saved: SavedLocation[];           // SavedLocation = GeoLocation & { favorite: boolean; savedAt: number }
  recents: GeoLocation[];           // most recent first, max 8, excludes nothing
  setActive(location: GeoLocation): void;   // also pushes to recents
  save(location: GeoLocation): void;
  remove(id: string): void;
  toggleFavorite(id: string): void;
  isSaved(id: string): boolean;
  clearRecents(): void;
}
```

### Units and formatting (`src/lib/units.ts`, `src/lib/format.ts`, owned by the foundation)

All take canonical values (see `models/index.ts`) and return display strings; `null` renders as an em dash with the accessible text "not available".

- `formatTemperature(celsius, prefs, { withUnit? })`, `formatWind(kmh, prefs)`, `formatPrecipitation(mm, prefs)`, `formatPressure(hpa, prefs)`, `formatDistance(metres, prefs)`, `formatPercent(value)`, `formatCompassDirection(degrees)`
- `convertTemperature`, `convertWind`, … for charts that need numbers rather than strings
- `formatTime(epochMs, timezone, prefs)`, `formatDay(epochMs, timezone)`, `formatDuration(seconds)`

### Routes (`src/app/router/routes.ts`, owned by the shell)

| Path | Label | Icon (Lucide) | Page component | Owner |
|---|---|---|---|---|
| `/` | Today | `Sun` | `TodayPage` from `@/features/current-weather` | current + forecasts |
| `/air` | Air | `Wind` | `AirQualityPage` from `@/features/air-quality` | environment |
| `/map` | Map | `Map` | `WeatherMapPage` from `@/features/weather-map` | locations + map |
| `/history` | History | `History` | `HistoryPage` from `@/features/history` | environment |
| `/places` | Places | `MapPin` | `PlacesPage` from `@/features/locations` | locations + map |
| `/settings` | Settings | `Settings` | `SettingsPage` from `@/features/settings` | shell |

Desktop: the sidebar lists all six. Phone: the tab bar shows the first five; Settings is reached from a header icon button.

### Cross-feature components

| Export | From | Used by |
|---|---|---|
| `LocationSearch` | `@/features/locations` | AppShell header, PlacesPage |
| `UseMyLocationButton` | `@/features/locations` | AppShell header, empty states |
| `AirQualitySummaryCard` | `@/features/air-quality` | TodayPage |
| `ConditionIcon` | `@/components/weather` | everywhere |

Each feature folder has an `index.ts` that exports only its public components.

## Design rules that affect code

- All colours, sizes, radii and durations come from YBZ tokens (Tailwind utilities from `dist/tailwind/theme.css` or `--c-*` / `--ybz-*` variables). No hex in product code except the two pre-paint values in `index.html`.
- SVG presentation attributes cannot read CSS variables. Style chart strokes and fills with classes or `style={{ stroke: "var(--c-text-1)" }}`, or `currentColor`.
- MapLibre styles cannot read CSS variables either. The map reads token values with `getComputedStyle(document.documentElement)` and re-applies them when the theme changes. This is the one place JavaScript reads token values.
- Weather is shown without hue: temperature by numbers and line position, precipitation by bar length, series by grey level plus stroke style (see the design system's `docs/data-visualization.md`).
