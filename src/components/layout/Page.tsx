import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Column widths from the YBZ layout page: `panel` 400px for forms, `wide` 560px for
 * tools whose output needs width, `dashboard` up to 1160px for multi-column pages
 * (the documented LTB Home maximum), `full` for the map canvas.
 */
export type PageWidth = "panel" | "wide" | "dashboard" | "full";

const WIDTH_CLASS: Record<PageWidth, string> = {
  panel: "md:max-w-panel",
  wide: "md:max-w-panel-wide",
  dashboard: "md:max-w-[72.5rem]",
  full: "",
};

export interface PageProps {
  /** The page's h1. */
  title: ReactNode;
  /** One line under the headline in muted text ("Updated 14:05 · Europe/London"). */
  meta?: ReactNode;
  /** Right of the headline: at most one primary action, otherwise ghost buttons. */
  actions?: ReactNode;
  width?: PageWidth;
  children: ReactNode;
}

/** The content panel every route renders into. The shell provides the scroll container. */
export function Page({ title, meta, actions, width = "dashboard", children }: PageProps) {
  return (
    <div
      className={cn(
        "w-full min-w-0 pt-panel-top-mobile px-panel-x-mobile pb-panel-bottom-mobile",
        "md:pt-panel-top md:px-panel-x md:pb-panel-top",
        WIDTH_CLASS[width],
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-4 mb-stack-xl md:mb-stack-2xl">
        <div className="min-w-0">
          <h1 className="text-headline-mobile md:text-headline text-text-primary">{title}</h1>
          {meta !== undefined && <p className="mt-stack-xs text-caption text-text-muted tabular-nums">{meta}</p>}
        </div>
        {actions !== undefined && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}
