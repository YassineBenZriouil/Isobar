import type { ReactNode } from "react";
import { DisplayValue } from "@/components/ui";
import { cn } from "@/lib/cn";

export interface Stat {
  label: string;
  /** A formatted value; "—" is read as "not available". */
  value: ReactNode;
  /** Optional second line in muted text (a category, a direction). */
  note?: ReactNode;
}

/** A definition list of label-over-value tiles, two to four across. */
export function StatGrid({ stats, className }: { stats: readonly Stat[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-stack-lg", className)}>
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0">
          <dt className="text-label uppercase text-text-muted">{stat.label}</dt>
          <dd className="mt-stack-xs text-value text-text-primary tabular-nums break-words">
            <DisplayValue value={stat.value} />
            {stat.note !== undefined && <span className="block text-caption text-text-muted">{stat.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
