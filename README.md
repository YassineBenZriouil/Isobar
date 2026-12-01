# Isobar

**Isobar: the weather, read plainly.**

Isobar shows the weather for any place: current conditions, hourly and daily forecasts, air quality, radar, observed history and a side-by-side comparison of saved places. Numbers come first, in your units and in the place's local time, followed by one short line where it helps. Forecasts say what is likely, not what is certain.

It runs entirely in the browser and reads keyless public APIs (Open-Meteo, RainViewer, OpenFreeMap) directly, so there is no backend and no account. The interface follows the YBZ Design System: black, white and greys, dark theme by default, with a light theme. The name comes from the lines of equal pressure on a weather chart; the mark is three of them around a low. Name, voice and mark are described in [docs/brand.md](docs/brand.md).

## Features

### Today

- Current conditions for the active place: temperature, feels like, condition, wind with direction, gusts, humidity, pressure, visibility, cloud cover, UV index, daylight, sunrise and sunset.
- Local time and "updated" time shown in the place's own time zone, not the browser's.
- A compact air quality summary card.

### Forecasts

- Next 48 hours as a chart (temperature, feels like, chance of precipitation) and an hour-by-hour list for 12, 24 or 48 hours.
- Daily forecast for 7 or 14 days, switchable on the page and in Settings.

### Insights

- Short, rule-based notes derived from the forecast and air quality data: rain starting soon, the warmest hour, wind picking up, elevated UV, and poor air quality or pollutants above the WHO guideline. Nothing is generated; each insight comes from a rule over the provider's numbers.

### Air quality

- European AQI or US AQI, with the category for the chosen standard.
- Pollutant concentrations (PM2.5, PM10, carbon monoxide, nitrogen dioxide, ozone, sulphur dioxide).
- A 48-hour AQI trend, the UV index, and pollen where it is available (Europe only).

### Map

- Animated precipitation radar for the past 2 hours, with play and pause and a frame picker. Animation respects reduced-motion settings.
- Grid layers for temperature, wind, cloud cover and precipitation, sampled at up to 40 points in view.
- Click or tap any point to show the weather there. Grid values are also available as a list.

### History

- Observed daily history (ERA5 reanalysis) for the last 7, 30 or 90 days, the last year, or a custom range of up to 366 days.
- Summary of the warmest day, coldest night, wettest day and windiest day, with charts for temperature, precipitation, wind and gusts, and days by condition.
- The next 7 days of forecast compared with what was observed on the same dates last year.

### Places and comparison

- Place search in the top bar on every page (⌘K or Ctrl+K, or `/` when not typing; "Add a place" on the Places page jumps to it) and "use my location".
- Saved places, favourites and recent places, with undo after removing a place.
- Side-by-side comparison of 2 to 4 places.

### Settings, themes and units

- Units for temperature, wind, precipitation, pressure and distance, with defaults taken from the browser locale.
- 12-hour, 24-hour or automatic time format, and the default forecast length.
- Dark, light or automatic theme, applied before first paint so there is no flash. A `?theme=dark`, `light` or `auto` URL parameter pins the theme for that window without changing the saved choice.
- Clearing recent and saved places, and resetting settings.

### About

- What each page shows, every data source with its attribution and licence, whether the optional OpenWeatherMap fallback is configured, known limits, what stays in the browser, and the version. Linked from the sidebar and, on phones, from Settings.

## Screenshots

Screenshots live in `docs/screenshots/`:

- `today-dark.png`
- `today-light.png`
- `today-mobile.png`
- `air.png`
- `map.png`
- `history.png`
- `places.png`

## Tech stack

| Layer | Choice |
|---|---|
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) |
| Build | Vite 8 |
| UI | React 19 |
| Routing | React Router 8 (`react-router`) |
| Styling | Tailwind CSS 4 with YBZ Design System tokens |
| Data fetching and caching | TanStack Query 5 |
| Validation | Zod 4 |
| Charts | Recharts 3 |
| Maps | MapLibre GL 6 |
| Icons | Lucide React |
| Tests | Vitest, Testing Library, jsdom |
| Lint | ESLint 10 with `typescript-eslint` (strict type-checked) |

## Architecture

Components never fetch. They call TanStack Query hooks in `src/services/weather/hooks.ts`, which call provider adapters that validate every response with Zod and return normalised models in canonical units. Two small `localStorage`-backed stores hold preferences and places, and a third holds the theme. One route registry drives the router, the desktop sidebar and the phone tab bar. Features live in `src/features/<name>/` and import each other only through each folder's `index.ts`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full contract: data flow, hooks, stores, routes, error handling, offline behaviour, map rendering and testing.

## Data providers and attribution

| Provider | Used for | Key | Licence and terms |
|---|---|---|---|
| [Open-Meteo](https://open-meteo.com/) | Forecast, air quality (CAMS), history (ERA5), map grid, place search (GeoNames) | none | Data under CC BY 4.0; free tier is for non-commercial use |
| [RainViewer](https://www.rainviewer.com/) | Radar tiles, past 2 hours | none | Free for personal, educational and small community use; attribution required |
| [OpenFreeMap](https://openfreemap.org/) with [OpenStreetMap](https://www.openstreetmap.org/copyright) data | Base map tiles (Positron style) | none | OpenStreetMap data under ODbL; attribution shown in the map's attribution control |
| [OpenWeatherMap](https://openweathermap.org/) (optional) | Fallback for current conditions only | `VITE_OPENWEATHERMAP_API_KEY` | Attribution to OpenWeather required |

Each data bundle carries its own provenance, and the UI shows the provider's attribution next to the data. Details, limits and the exact attribution text are in [docs/API-PROVIDERS.md](docs/API-PROVIDERS.md).

### Known limitations

- Pollen data covers Europe only (CAMS European domain). Elsewhere the app says pollen is not available for the region.
- Observed history lags real time. ERA5 is complete only up to about a week ago, so the end date is clamped to today at the location minus `ARCHIVE_LAG_DAYS` (7).
- Radar tiles stop at zoom 7; the map scales zoom-7 tiles up beyond that. RainViewer serves only a blue colour scheme, which the app renders in greyscale.
- There are no weather alerts. None of the keyless providers supplies official warnings.
- The OpenWeatherMap fallback supplies current conditions only: no hourly or daily forecast, no UV index.
- Open-Meteo's free tier is non-commercial and has daily, hourly and per-minute call limits, counted per IP address.
- Each map grid refresh counts as up to 40 Open-Meteo calls, because every sampled point is counted as a call.

## Installation

Requirements: Node.js 22.22.2 or later on the 22 line, 24.15 or later, or 26 and later (the tightest constraints come from React Router, jsdom and Vitest; development uses Node 26), and npm.

```sh
git clone --recurse-submodules <repository-url>
cd Weather-App
npm install
```

If you cloned without `--recurse-submodules`, fetch the design system with:

```sh
git submodule update --init
```

The YBZ Design System lives in `vendor/YBZ-Design-System` as a git submodule, pinned to commit `2598a73` (package version 1.0.0). The design-system repository has no `v1.0.0` tag yet; once it does, re-pin the submodule to that tag. The app imports its token CSS and Tailwind theme directly from `vendor/`, so the build fails without the submodule.

## Environment

Copy `.env.example` to `.env`. The only variable is optional:

| Variable | Purpose |
|---|---|
| `VITE_OPENWEATHERMAP_API_KEY` | Enables OpenWeatherMap as a fallback for current conditions when Open-Meteo is unreachable, rate-limited or unavailable |

Vite inlines every `VITE_*` value into the public JavaScript bundle, so this key is visible to anyone who loads the app. It is not a secret: use a key restricted to this purpose, and never put a secret in a `VITE_*` variable. The app works fully without it. Restart the dev server after changing `.env`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Type-check (`tsc -b`) and build for production into `dist/`; every page except Today loads as its own chunk |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type-check without emitting |
| `npm run lint` | Run ESLint over the project |
| `npm test` | Run all tests once |
| `npm run test:watch` | Run tests in watch mode |
| `npx vitest run src/lib/format.test.ts` | Run one test file |
| `npx vitest run -t "name"` | Run tests whose name matches |

## Deploying (Vercel)

The repo is ready for Vercel as a static Vite site; `vercel.json` sets it up.

- **Settings:** Vercel detects Vite. The build command is `npm run build` and the output directory is `dist`. Use Node 22.22 or newer (`engines` in `package.json`).
- **Routes:** every path except `/assets/*` rewrites to `index.html`, so `/air`, `/map` and the other pages load on refresh. Hashed files in `/assets` are cached for a year.
- **Design system:** the `vendor/YBZ-Design-System` submodule is private, so Vercel can't clone it. Vercel may log that it couldn't fetch the submodule; that's expected. The build doesn't need it: it uses unchanged copies of the pinned CSS in `src/styles/ybz/`, and `src/styles/ybz/ybz-copies.test.ts` fails locally if they drift. After moving the submodule pin, copy the two files again (see the test for the commands).
- **Environment:** nothing is required. To enable the OpenWeatherMap fallback, add `VITE_OPENWEATHERMAP_API_KEY` in the Vercel project's environment variables. It is built into the public bundle, so use a key you're happy to expose.
- **Provider terms:** Open-Meteo's free API and RainViewer are for non-commercial use. A commercial deployment needs Open-Meteo's paid plan and RainViewer's permission.
