import { History, Info, Map as MapIcon, MapPin, Settings, Sun, Wind } from "lucide-react";
import { lazy, type ComponentType } from "react";
import type { NavItem } from "@/components/layout";
import { TodayPage } from "@/features/current-weather";

/*
 * Today is the landing page and stays in the main chunk. Every other page loads on first
 * visit (router.tsx wraps each route in Suspense with RouteFallback); the map page in
 * particular keeps MapLibre out of the main chunk.
 */
const AirQualityPage = lazy(() =>
  import("@/features/air-quality").then((module) => ({ default: module.AirQualityPage })),
);
const WeatherMapPage = lazy(() =>
  import("@/features/weather-map").then((module) => ({ default: module.WeatherMapPage })),
);
const HistoryPage = lazy(() => import("@/features/history").then((module) => ({ default: module.HistoryPage })));
const PlacesPage = lazy(() => import("@/features/locations").then((module) => ({ default: module.PlacesPage })));
const SettingsPage = lazy(() =>
  import("@/features/settings").then((module) => ({ default: module.SettingsPage })),
);
const AboutPage = lazy(() => import("@/features/about").then((module) => ({ default: module.AboutPage })));

export interface AppRoute extends NavItem {
  /** Document title prefix: "Air quality · Isobar". */
  title: string;
  Component: ComponentType;
}

export const APP_NAME = "Isobar";

/**
 * The one registry. Its order drives the sidebar (all entries), the tab bar (first
 * five) and the route table. Settings and About come after the five tabs: phones reach
 * Settings from the top bar and About from a link row on Settings.
 */
export const APP_ROUTES: readonly AppRoute[] = [
  { path: "/", label: "Today", title: "Today", icon: Sun, Component: TodayPage },
  { path: "/air", label: "Air", title: "Air quality", icon: Wind, Component: AirQualityPage },
  { path: "/map", label: "Map", title: "Map", icon: MapIcon, Component: WeatherMapPage },
  { path: "/history", label: "History", title: "History", icon: History, Component: HistoryPage },
  { path: "/places", label: "Places", title: "Places", icon: MapPin, Component: PlacesPage },
  { path: "/settings", label: "Settings", title: "Settings", icon: Settings, Component: SettingsPage },
  { path: "/about", label: "About", title: "About", icon: Info, Component: AboutPage },
];

export const NOT_FOUND_TITLE = "Page not found";

function normalisePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

export function findRoute(pathname: string): AppRoute | undefined {
  const path = normalisePath(pathname);
  return APP_ROUTES.find((route) => route.path === path);
}

/** "Air quality · Isobar"; unknown paths get "Page not found · Isobar". */
export function documentTitleFor(pathname: string): string {
  return `${findRoute(pathname)?.title ?? NOT_FOUND_TITLE} · ${APP_NAME}`;
}
