import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A static placeholder block that holds the layout while data loads. It does not pulse
 * or shimmer (no decorative motion), so it is reduced-motion safe by construction.
 * Pair it with a LoadingNotice so the state is also in words.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("bg-surface-chrome rounded-tab", className)} />;
}

/** One line of text in the place the content will appear: "Loading forecast…". */
export function LoadingNotice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="status" aria-live="polite" className={cn("text-body text-text-muted", className)}>
      {children}
    </p>
  );
}
