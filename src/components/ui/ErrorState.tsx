import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { GhostButton } from "./Button";

export interface ErrorStateProps {
  /** What happened: "Couldn't load the forecast." */
  title: string;
  /** What to do: "Check your connection and try again." */
  body?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Disable the retry button while a retry is running. */
  retrying?: boolean;
  className?: string;
}

/** A failed request, shown in place of the content it replaces. */
export function ErrorState({
  title,
  body,
  onRetry,
  retryLabel = "Try again",
  retrying = false,
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-2", className)}>
      <p className="text-value text-error-text">{title}</p>
      {body && <p className="text-body text-text-muted max-w-[460px]">{body}</p>}
      {onRetry && (
        <GhostButton
          className="mt-2"
          onClick={onRetry}
          disabled={retrying}
          aria-busy={retrying || undefined}
          icon={<RefreshCw aria-hidden="true" size={16} strokeWidth={1.75} />}
        >
          {retryLabel}
        </GhostButton>
      )}
    </div>
  );
}
