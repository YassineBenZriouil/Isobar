/**
 * Theme preference, per the YBZ theme-switching pattern: `localStorage["theme"]` holds
 * the raw string `dark` / `light` / `auto` (not JSON, because the pre-paint script in
 * index.html reads it), the `.light` class on <html> switches every token, and
 * <meta name="theme-color"> follows.
 */
import { useSyncExternalStore } from "react";
import { z } from "zod";
import { createPersistedStore, type PersistedStore } from "@/lib/storage";

export const THEME_STORAGE_KEY = "theme";
/** `?theme=dark|light|auto` pins the theme for this window, as the pre-paint script does. */
export const THEME_URL_PARAM = "theme";

export type Theme = "dark" | "light" | "auto";
export type EffectiveTheme = "dark" | "light";

/** Mirrors the two pre-paint values in index.html; the only hex allowed in product code. */
const THEME_COLOR: Record<EffectiveTheme, string> = { dark: "#000000", light: "#f5f5f7" };

const themeSchema = z.enum(["dark", "light", "auto"]);

export function parseTheme(raw: string | null): Theme {
  const result = themeSchema.safeParse(raw?.trim().toLowerCase());
  return result.success ? result.data : "dark";
}

const storedTheme = createPersistedStore<Theme>({
  key: THEME_STORAGE_KEY,
  parse: parseTheme,
  serialize: (value) => value,
});

/* ---- URL override ("URL wins", as in FlipClock) ------------------------------------- */

/** The `?theme=` value, or null when absent. Read exactly like the pre-paint script in index.html. */
export function readUrlTheme(): Theme | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = new URLSearchParams(window.location.search).get(THEME_URL_PARAM);
    return raw ? parseTheme(raw) : null;
  } catch {
    return null;
  }
}

/** Rewrites `?theme=` in place, only when the URL already has it. */
function writeUrlTheme(theme: Theme): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(THEME_URL_PARAM)) return;
    url.searchParams.set(THEME_URL_PARAM, theme);
    // Keep the router's history state; only the query string changes.
    window.history.replaceState(window.history.state, "", url);
  } catch {
    // History unavailable: the in-memory value still applies.
  }
}

let urlTheme: Theme | null = readUrlTheme();

/**
 * The effective preference: `?theme=` when present (never persisted on load), otherwise the
 * stored value. An explicit change (setTheme / toggleTheme) is stored and, when the URL
 * carries the parameter, written back to it so the pin and the label stay in step.
 */
export const themeStore: PersistedStore<Theme> = {
  getSnapshot: () => urlTheme ?? storedTheme.getSnapshot(),
  subscribe: storedTheme.subscribe,
  set(next) {
    if (urlTheme !== null) {
      urlTheme = next;
      writeUrlTheme(next);
    }
    storedTheme.set(next);
  },
  update(updater) {
    themeStore.set(updater(themeStore.getSnapshot()));
  },
  reload() {
    urlTheme = readUrlTheme();
    storedTheme.reload();
  },
};

/* ---- System preference (prefers-color-scheme) --------------------------------------- */

const LIGHT_QUERY = "(prefers-color-scheme: light)";

function lightQuery(): MediaQueryList | null {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(LIGHT_QUERY)
    : null;
}

function getSystemTheme(): EffectiveTheme {
  return lightQuery()?.matches ? "light" : "dark";
}

function subscribeSystemTheme(listener: () => void): () => void {
  const query = lightQuery();
  if (!query) return () => undefined;
  query.addEventListener("change", listener);
  return () => {
    query.removeEventListener("change", listener);
  };
}

export function resolveTheme(theme: Theme, system: EffectiveTheme = getSystemTheme()): EffectiveTheme {
  return theme === "auto" ? system : theme;
}

/* ---- Applying to the document ------------------------------------------------------- */

export function applyTheme(effective: EffectiveTheme): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("light", effective === "light");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[effective]);
}

/**
 * Keeps <html> in step with the stored theme and, while it is `auto`, with the OS.
 * Call once at start-up (AppProviders does); returns a cleanup function.
 */
export function startThemeSync(): () => void {
  const apply = () => {
    applyTheme(resolveTheme(themeStore.getSnapshot()));
  };
  apply();
  const unsubscribeStore = themeStore.subscribe(apply);
  const unsubscribeSystem = subscribeSystemTheme(apply);
  return () => {
    unsubscribeStore();
    unsubscribeSystem();
  };
}

export function setTheme(theme: Theme): void {
  themeStore.set(theme);
}

/** Cycles dark and light only; from auto it picks the opposite of what is showing. */
export function toggleTheme(): void {
  const current = resolveTheme(themeStore.getSnapshot());
  themeStore.set(current === "dark" ? "light" : "dark");
}

export function useTheme(): {
  theme: Theme;
  effectiveTheme: EffectiveTheme;
  setTheme: typeof setTheme;
  toggleTheme: typeof toggleTheme;
} {
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.getSnapshot, themeStore.getSnapshot);
  const system = useSyncExternalStore(subscribeSystemTheme, getSystemTheme, () => "dark" as const);
  return { theme, effectiveTheme: resolveTheme(theme, system), setTheme, toggleTheme };
}
