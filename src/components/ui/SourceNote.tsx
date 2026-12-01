import { cn } from "@/lib/cn";
import type { Provenance } from "@/services/weather/models";

export interface SourceNoteProps {
  provenance: Provenance;
  /** The bundle came from the fallback provider. */
  isFallback?: boolean;
  className?: string;
}

/** Attribution line shown near the data it credits (a licence requirement). */
export function SourceNote({ provenance, isFallback = false, className }: SourceNoteProps) {
  return (
    <p className={cn("text-caption text-text-muted", className)}>
      {isFallback ? "Backup source: " : "Source: "}
      <a
        href={provenance.attributionUrl}
        target="_blank"
        rel="noreferrer"
        className="underline underline-offset-2 decoration-border-input hover:text-text-primary hover:decoration-text-primary transition-colors duration-(--ybz-motion-duration-hover) ease-standard rounded-chip"
      >
        {provenance.attribution}
      </a>
      <span className="sr-only"> (opens in a new tab)</span>
    </p>
  );
}
