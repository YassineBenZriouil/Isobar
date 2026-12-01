import { useRef } from "react";
import { GhostButton } from "@/components/ui";
import type { UndoEntry } from "./useUndo";

export interface UndoNoticeProps {
  entry: UndoEntry | null;
  onDone: () => void;
  onPause: (paused: boolean) => void;
}

/** In-place undo line (the toast's content, shown where the change happened). */
export function UndoNotice({ entry, onDone, onPause }: UndoNoticeProps) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      aria-live="polite"
      onPointerEnter={() => {
        onPause(true);
      }}
      onPointerLeave={() => {
        onPause(false);
      }}
      onFocus={() => {
        onPause(true);
      }}
      onBlur={(event) => {
        if (!ref.current?.contains(event.relatedTarget)) onPause(false);
      }}
    >
      {entry !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 px-3 py-2 bg-surface-chrome border border-border-input rounded-control">
          <p className="text-body text-text-secondary">
            {entry.message}.<span className="sr-only"> Undo is available.</span>
          </p>
          <GhostButton
            onClick={() => {
              entry.undo();
              onDone();
            }}
          >
            Undo
          </GhostButton>
        </div>
      )}
    </div>
  );
}
