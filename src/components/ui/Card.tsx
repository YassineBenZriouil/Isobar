import { useId, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Uppercase section label above the content; also names the region. */
  label?: string;
  /** Actions shown on the label row, right-aligned (e.g. a ghost button). */
  actions?: ReactNode;
  children?: ReactNode;
}

/** Flat panel one luminance step above the page. Never nest cards. */
export function Card({ label, actions, className, children, ...rest }: CardProps) {
  const labelId = useId();
  const hasHeader = label !== undefined || actions !== undefined;
  return (
    <section
      aria-labelledby={label !== undefined ? labelId : undefined}
      className={cn(
        "bg-surface-card border border-border-subtle rounded-card-mobile md:rounded-card",
        "p-card-padding-mobile md:p-card-padding min-w-0",
        className,
      )}
      {...rest}
    >
      {hasHeader && (
        <div className="flex items-center justify-between gap-3 mb-3 min-h-6">
          {label !== undefined && (
            <h2 id={labelId} className="text-label uppercase text-text-muted">
              {label}
            </h2>
          )}
          {actions !== undefined && <div className="flex items-center gap-2 ml-auto">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
