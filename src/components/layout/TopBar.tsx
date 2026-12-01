import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TopBarProps {
  /** Place search; takes the remaining width (capped on desktop). */
  search?: ReactNode;
  /** Icon buttons on the right (use my location, settings on phones). */
  actions?: ReactNode;
  className?: string;
}

/**
 * The strip above the content panel: place search and location actions. It sits outside
 * the scroll container so it stays put, and pads the top safe-area inset for a
 * standalone web app under the status bar.
 */
export function TopBar({ search, actions, className }: TopBarProps) {
  return (
    <header
      className={cn(
        "relative z-(--ybz-z-raised) shrink-0 bg-bg-page border-b border-border-subtle",
        "pt-[env(safe-area-inset-top)]",
        className,
      )}
    >
      <div className="flex items-center gap-2 px-panel-x-mobile md:px-panel-x py-2 md:py-3">
        <div className="min-w-0 flex-1 md:max-w-panel-wide">{search}</div>
        {actions !== undefined && <div className="flex shrink-0 items-center gap-1 md:ml-auto">{actions}</div>}
      </div>
    </header>
  );
}
