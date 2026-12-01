import { Link, NavLink } from "react-router";
import { IsobarMark } from "@/components/brand";
import { cn } from "@/lib/cn";
import { isRootPath, type NavItem } from "./nav";
import { ThemeToggle } from "./ThemeToggle";
import { APP_VERSION } from "./version";

export interface SidebarProps {
  items: readonly NavItem[];
  className?: string;
}

/**
 * Desktop navigation (768px and wider): 200px chrome column, the Isobar mark and app title
 * as a Home link (the mark is `currentColor`, so it follows the title's states),
 * one row per registry entry, theme toggle and version in the footer. The sidebar is
 * fixed; only its list scrolls. Selection is a fill and a weight shift, no accent bar.
 */
export function Sidebar({ items, className }: SidebarProps) {
  return (
    <aside
      className={cn(
        "flex w-sidebar shrink-0 flex-col bg-surface-chrome border-r border-border-default",
        "pt-8 pb-[max(2rem,env(safe-area-inset-bottom))]",
        className,
      )}
    >
      <div className="px-2 mb-6">
        <Link
          to="/"
          aria-label="Isobar, go to Today"
          className={cn(
            "inline-flex items-center gap-2 px-3 py-1 rounded-tab text-app-title uppercase text-text-ghost",
            "hover:text-text-primary focus-visible:text-text-primary",
            "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
          )}
        >
          <IsobarMark size={16} />
          Isobar
        </Link>
      </div>

      <nav aria-label="Primary" className="min-h-0 flex-1 overflow-y-auto px-2">
        <ul className="flex flex-col gap-[2px]">
          {items.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                end={isRootPath(item.path)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2.5 px-3 py-[0.55rem] rounded-tab text-tab",
                    "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
                    "focus-visible:outline-offset-[-2px]",
                    isActive
                      ? "bg-state-active text-text-primary font-medium"
                      : "font-normal text-text-muted hover:bg-state-hover hover:text-text-secondary focus-visible:bg-state-hover active:bg-state-active",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      aria-hidden="true"
                      strokeWidth={1.75}
                      className={cn("size-icon-sm shrink-0", isActive ? "text-icon-active" : "text-icon-inactive")}
                    />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-auto px-2 pt-4 flex flex-col gap-2">
        <ThemeToggle />
        <p className="px-3 text-caption text-text-ghost tabular-nums">v{APP_VERSION}</p>
      </div>
    </aside>
  );
}
