/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Optional OpenWeatherMap key enabling the current-conditions fallback. Like every `VITE_*`
   * variable it is inlined into the public JavaScript bundle: never put a secret here.
   */
  readonly VITE_OPENWEATHERMAP_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** package.json version, injected by vite.config.ts `define`. */
declare const __APP_VERSION__: string;
