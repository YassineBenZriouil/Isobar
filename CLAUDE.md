# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Standard Create React App (`react-scripts`):

- `npm start` — dev server at http://localhost:3000, hot reload
- `npm test` — Jest/RTL watch mode (`npm test -- --watchAll=false` for single run)
- `npm run build` — production build to `build/`

No lint script defined; ESLint runs via CRA's built-in `react-app` config during `start`/`build`.

## Architecture

Single-screen React app, no routing, no state management library, no backend.

- `src/index.js` — mounts `App` into `#root`, imports `theme.css` before anything else
- `src/App.js` — trivial wrapper, renders `Weather`
- `src/Weather.js` — entire app logic lives here: fetches current weather from OpenWeatherMap (`api.openweathermap.org/data/2.5/weather`) by city name, holds state (`weatherData`, `city`, `error`, `hasReading`, `isLoading`) via `useState`/`useEffect`, fetches London on mount, refetches on form submit
- `src/WeatherIcon.js` — monochrome inline-SVG line icons keyed by condition family (`clear`, `clouds`, `rain`, `snow`, `thunderstorm`, `mist`, `default`)
- `src/theme.css` — the Global Colors Location: CSS custom properties for color, font, radius, shadow and motion (`--color-*`, `--font-*`, `--radius`, `--shadow-panel`, `--ease`). Every other stylesheet must read tokens from here, not hardcode new values (per `UnVibeCode.md`)
- `src/Weather.css` — layout and component styling, built on the `theme.css` tokens

Design direction is committed in `UnVibeCode.md`: industrial-mono, instrument-panel aesthetic (flat panel, hard offset shadow, monospace data readouts, one accent color). Read that file before touching any UI — it bans the typical AI-generated look (glassmorphism, gradient text, soft gray-border-plus-shadow cards, Bootstrap blue, stock-photo backgrounds, etc).

`Weather.js` maps the API's free-text weather description to a condition family (`conditionFamily`/`CONDITION_FAMILIES`) that both `WeatherIcon` and any future condition-based styling key off. Temperature is returned in Kelvin by the API and converted to Celsius inline (`- 273.15`); wind speed is converted from m/s to km/h inline (`* 3.6`).

The OpenWeatherMap API key is read from `process.env.REACT_APP_WEATHER_API_KEY` (`.env`, gitignored). `.env.example` documents the variable. The key was previously hardcoded and committed in `src/Weather.js` history — it should be rotated in the OpenWeatherMap dashboard since it's already exposed.
