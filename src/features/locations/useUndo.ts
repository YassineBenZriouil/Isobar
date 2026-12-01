import { useCallback, useEffect, useState } from "react";

export const UNDO_TIMEOUT_MS = 8000;

export interface UndoEntry {
  /** Past tense with what changed: "Removed Paris". */
  message: string;
  undo: () => void;
}

/** One pending undo at a time; it expires after 8 s unless the pointer or focus rests on it. */
export function useUndo() {
  const [entry, setEntry] = useState<UndoEntry | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (entry === null || paused) return;
    const timer = window.setTimeout(() => {
      setEntry(null);
    }, UNDO_TIMEOUT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [entry, paused]);

  const offer = useCallback((next: UndoEntry) => {
    setEntry(next);
  }, []);
  const dismiss = useCallback(() => {
    setEntry(null);
    setPaused(false);
  }, []);

  return { entry, offer, dismiss, setPaused };
}
