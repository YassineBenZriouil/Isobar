import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  /** States the fact: "No saved places yet". */
  title: string;
  /** One line with the next step. */
  body?: string;
  actions?: ReactNode;
  className?: string;
}

/** Plain, left-aligned text. No illustration. */
export function EmptyState({ title, body, actions, className }: EmptyStateProps) {
  return (
    <div role="status" className={cn("flex flex-col items-start gap-2", className)}>
      <p className="text-title text-text-primary">{title}</p>
      {body && <p className="text-body text-text-muted max-w-[460px]">{body}</p>}
      {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
