import { NavLink } from "react-router";
import { cn } from "@/lib/cn";
import { isRootPath, TAB_BAR_SLOTS, type NavItem } from "./nav";

export interface TabBarProps {
  /** The full registry; the bar shows the first five entries. */
  items: readonly NavItem[];
  className?: string;
}

/**
 * Phone navigation (below 768px): 56px items, 18px icon over the label, active item in
 * primary text with no fill, pads the home indicator with the bottom safe-area inset.
 */
export function TabBar({ items, className }: TabBarProps) {
  return (
    <nav
      aria-label="Primary"
      className={cn(
        "shrink-0 z-(--ybz-z-tab-bar) bg-surface-chrome border-t border-border-default",
        "pb-[env(safe-area-inset-bottom)]",
        className,
      )}
    >
      <ul className="flex">
        {items.slice(0, TAB_BAR_SLOTS).map((item) => (
          <li key={item.path} className="flex-1 min-w-0">
            <NavLink
              to={item.path}
              end={isRootPath(item.path)}
              className={({ isActive }) =>
                cn(
                  "flex min-h-tab-bar flex-col items-center justify-center gap-[3px] px-1",
                  "active:bg-state-hover focus-visible:bg-state-hover focus-visible:outline-offset-[-2px]",
                  isActive ? "text-text-primary" : "text-text-ghost",
                )
              }
            >
              <item.icon aria-hidden="true" strokeWidth={1.75} className="size-icon-md shrink-0" />
              <span className="block max-w-(--ybz-size-tab-bar-label) truncate text-tab-bar">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
