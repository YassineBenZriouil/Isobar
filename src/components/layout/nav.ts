import type { LucideIcon } from "lucide-react";

/** One page in the navigation registry, as the sidebar and tab bar see it. */
export interface NavItem {
  path: string;
  /** Sentence case, 12 characters or fewer so it fits the tab bar. */
  label: string;
  icon: LucideIcon;
}

/** The tab bar shows the first five registry entries; the rest are reached otherwise. */
export const TAB_BAR_SLOTS = 5;

/** `/` is only active on itself, not on every path below it. */
export function isRootPath(path: string): boolean {
  return path === "/";
}
