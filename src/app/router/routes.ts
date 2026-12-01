import { History, Map as MapIcon, MapPin, Settings, Sun, Wind } from "lucide-react";
import { lazy, type ComponentType } from "react";
import type { NavItem } from "@/components/layout";
import { AirQualityPage } from "@/features/air-quality";
import { TodayPage } from "@/features/current-weather";
import { HistoryPage } from "@/features/history";
import { PlacesPage } from "@/features/locations";
import { SettingsPage } from "@/features/settings";

/** MapLibre is heavy: the map page is its own chunk, loaded on first visit. */
const WeatherMapPage = lazy(() =>
  import("@/features/weather-map").then((module) => ({ default: module.WeatherMapPage })),
);

export interface AppRoute extends NavItem {
  /** Document title prefix: "Air quality · Weather". */
  title: string;
  Component: ComponentType;
}

export const APP_NAME = "Weather";

/**
 * The one registry. Its order drives the sidebar (all entries), the tab bar (first
 * five) and the route table. Settings is last so phones reach it from the top bar.
 */
export const APP_ROUTES: readonly AppRoute[] = [
  { path: "/", label: "Today", title: "Today", icon: Sun, Component: TodayPage },
  { path: "/air", label: "Air", title: "Air quality", icon: Wind, Component: AirQualityPage },
  { path: "/map", label: "Map", title: "Map", icon: MapIcon, Component: WeatherMapPage },
  { path: "/history", label: "History", title: "History", icon: History, Component: HistoryPage },
  { path: "/places", label: "Places", title: "Places", icon: MapPin, Component: PlacesPage },
  { path: "/settings", label: "Settings", title: "Settings", icon: Settings, Component: SettingsPage },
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

/** "Air quality · Weather"; unknown paths get "Page not found · Weather". */
export function documentTitleFor(pathname: string): string {
  return `${findRoute(pathname)?.title ?? NOT_FOUND_TITLE} · ${APP_NAME}`;
}
