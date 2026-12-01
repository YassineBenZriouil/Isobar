# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The product is **Isobar** ("Isobar: the weather, read plainly."), a client-only weather app. The repository and folder are still named `Weather-App`.

## Design system

@vendor/YBZ-Design-System/DESIGN.md

The YBZ Design System (git submodule in `vendor/YBZ-Design-System`, imported above) is the authoritative UI spec. Never edit anything under `vendor/`. Before finishing any UI work, run `vendor/YBZ-Design-System/docs/governance/adoption-checklist.md` against the changed screens in both themes, at 390px and at desktop width.

`UnVibeCode.md` at the repo root is the pre-rebuild design direction and is superseded by the YBZ Design System. Do not follow it, and do not edit or delete it; the user will decide what happens to it.

## Brand

Name, voice, mark and the one sanctioned decorative motion are in `docs/brand.md`. In short:

- The product name is "Isobar" in copy and titles ("Air quality · Isobar", `APP_NAME` in `src/app/router/routes.ts`). Generic uses of "weather" stay lowercase and unchanged.
- Voice is a calm instrument: numbers first, then one short sentence; "likely" and "forecast", never certainty; no jokes, hype or exclamation marks.
- The mark is `IsobarMark` / `IsobarLogo` from `@/components/brand`, always `currentColor`, black or white only. Do not redraw it inline; the favicon in `public/` repeats its compact paths.
- React Bits Threads behind the Today current-conditions card is the only decorative motion. Do not add others.

## Commands

- `npm run dev` (Vite dev server), `npm run build` (`tsc -b` then `vite build`), `npm run preview`
- `npm run typecheck`, `npm run lint`
- `npm test` (all tests once), `npm run test:watch`
- One file: `npx vitest run src/lib/format.test.ts`; by name: `npx vitest run -t "name"`

Before handing work back, `npm run typecheck`, `npm run lint` and `npm test` must pass. If the submodule is missing, run `git submodule update --init`.

## TypeScript only

- All application source is `.ts` / `.tsx`. No `.js` / `.jsx` app modules.
- `strict` plus `noUncheckedIndexedAccess`: indexed access is `T | undefined`, so handle it.
- No `any`, no `as` casts (ESLint `consistent-type-assertions: never`; `as const` is fine), no non-null `!`. Narrow with type guards, `instanceof` or Zod instead.
- Validate every external response with Zod at the provider boundary (`fetchJson(url, schema, provider)` in `src/services/http.ts`). Persisted `localStorage` values are parsed with Zod too.

## Architecture essentials

Full contracts are in `docs/ARCHITECTURE.md`; provider facts, limits and attribution in `docs/API-PROVIDERS.md`.

- **Data flow:** components → hooks in `src/services/weather/hooks.ts` (TanStack Query) → `providerRegistry` / provider adapters → `fetchJson` + Zod → normalised models in `src/services/weather/models`. Components never call `fetch` and never import an adapter. New data means a new adapter plus a new hook.
- **Units and time:** models hold canonical units (°C, km/h, mm, hPa, metres, percent, µg/m³, seconds) and instants as epoch ms. Convert only at render time through `@/lib/format` / `@/lib/units`, and always format times in the location's IANA zone (`bundle.timezone`), never the browser's.
- **Missing data is `null`, never 0.** A measured 0 is real. Formatters render `null` as an em dash read as "not available".
- **Provenance:** every bundle carries `provenance`; show its attribution next to the data (`SourceNote`). Never drop attribution required by a provider's licence.
- **Fallback:** only forecasts fall back, from Open-Meteo to OpenWeatherMap, on `network` / `timeout` / `rate-limit` / `unavailable`, only when `VITE_OPENWEATHERMAP_API_KEY` is set. The fallback bundle is current conditions only (`isFallback: true`, empty `hourly` / `daily`). Never merge data from two providers into one bundle.
- **Errors:** adapters throw `WeatherServiceError` with a `kind`; the UI turns them into copy (what happened, then what to do) with `describeQueryError` and `staleReason` from `@/lib/queryCopy`, plus `useOnline` from `@/lib/useOnline`. Never add per-feature error copy. `not-found`, `invalid-response` and `timeout` are never retried (`shouldRetry` in `src/app/providers/queryClient.ts`, `retryTransient` in `hooks.ts`); other kinds get up to 2 retries.
- **Stores** (`@/stores`, `useSyncExternalStore` over `createPersistedStore`): `usePreferences` → `localStorage["weather.preferences"]`, `useLocations` → `localStorage["weather.locations"]`, `useTheme` → `localStorage["theme"]` (raw string `dark` / `light` / `auto`, read by the pre-paint script in `index.html`, so keep it a plain string). A `?theme=` URL parameter overrides it in both the pre-paint script and the store, and is not persisted unless the user changes the theme.
- **Routes:** `APP_ROUTES` in `src/app/router/routes.ts` is the one registry. It drives the route table, the sidebar (all entries) and the phone tab bar (first five). Settings and About sit after the five tabs: phones reach Settings from the top bar and About from a link row on Settings. Add a page by adding an entry there. Today is eager; every other page is `lazy` (keep new pages lazy).
- **Pages** render inside `Page` from `@/components/layout` with a `width`: `panel`, `wide`, `dashboard` (default) or `full` (map only). The place and time meta line comes from `usePageMeta` / `placeMeta` in `@/lib/pageMeta`.
- **Styling:** tokens only. Use the YBZ Tailwind token utilities (`bg-surface-card`, `text-text-muted`, ...) or `var(--c-*)` / `var(--ybz-*)`. No hex, no `rgb()`, no `dark:` variants: the `.light` class on `<html>` switches every token. No colour beyond black, white and greys (error red only for errors).
- **JavaScript reads tokens in three places only:** the map palette in `features/weather-map/mapStyle.ts` (`getComputedStyle`, re-applied on theme change because MapLibre cannot read CSS variables), the Threads colour behind the Today card (`--c-text-1`, re-read on theme change because WebGL cannot read CSS variables) and the pre-paint script in `index.html`, whose two hex values are mirrored by `THEME_COLOR` in `src/stores/theme.ts`.
- **Charts:** build with `@/components/charts` (`ChartFrame`, `seriesLineProps`, axis and grid props, `chartTooltipProps`). `ChartFrame` clones its chart with `accessibilityLayer={false}` and names the figure by its sr-only `summary` caption, so always give a meaningful summary. Series are told apart by grey level plus stroke style and marker (`SERIES_STYLES`), never hue; lines use `currentColor` with a text-colour class.
- **Map:** MapLibre's worker URL is set explicitly with `setWorkerUrl` (Vite pre-bundling breaks the default). MapLibre lives in its own `maplibre` chunk (`codeSplitting.groups` in `vite.config.ts`, alongside `charts` and `vendor`) and loads only with the lazy map page. Overlay sources and layers use the `wx-` prefix.

## Agent conventions

- One agent per task. Parallel agents only when their file ownership is disjoint; tasks that touch the same files run one after another.
- Agents do not commit. The lead commits each task on `main` (the only branch), one commit per task. No other branches, no worktrees.
- Ownership by folder:

  | Owner | Files |
  |---|---|
  | Foundation | `src/stores/`, `src/lib/`, `src/components/ui/`, `src/components/weather/`, `src/components/charts/`, `src/styles/`, `src/test/`, config files |
  | Shell | `src/app/`, `src/components/layout/`, `src/components/brand/`, `src/features/settings/`, `src/features/about/`, `index.html`, `public/` |
  | Data layer | `src/services/`, `docs/API-PROVIDERS.md` |
  | Current + forecasts | `src/features/current-weather/`, `src/features/forecasts/`, `src/features/insights/`, `src/components/reactbits/` |
  | Environment | `src/features/air-quality/`, `src/features/history/` |
  | Locations + map | `src/features/locations/`, `src/features/weather-map/` |
  | Docs | `README.md`, `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/brand.md` |

- Cross-feature imports go through each feature's `index.ts` only, never into another feature's files. If another feature needs a helper, export it from the owning feature's `index.ts` (as `features/forecasts` does for `StatGrid`, `uvCategory`, `withCurrentHour` and others). Helpers used by several features belong in `src/lib`.

## Engineering rules

- No new dependency without a stated reason it is needed; prefer what is already installed.
- Prefer keyless providers. Anything `VITE_*` is compiled into the public bundle, so it can never hold a secret.
- Never fabricate data: no placeholder numbers, no estimated values presented as data, no fake alerts. If a provider does not supply something, show that it is not available.
- Copy: sentence case, British English, no exclamation marks, no emoji. Error copy says what happened, then what to do, and never blames the user.
- Tests sit next to the code (`*.test.ts(x)`). Service tests that need no DOM start with `// @vitest-environment node`; provider tests use the fixtures in `src/services/weather/__fixtures__/`.
