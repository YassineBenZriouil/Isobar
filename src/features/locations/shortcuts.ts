/** Per the YBZ keyboard-shortcuts pattern: single keys never fire while the user types. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

export function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

/** ⌘K / Ctrl+K anywhere, or `/` when not typing. */
export function isFocusSearchShortcut(event: KeyboardEvent): boolean {
  if (event.isComposing || event.repeat) return false;
  if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
    return true;
  }
  return (
    event.key === "/" &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey &&
    !isEditableTarget(event.target)
  );
}

/**
 * More than one search field may be mounted (today only the header has one). Only the most recently
 * mounted field that asked for the shortcut receives it.
 */
const handlers: (() => void)[] = [];
let listening = false;

function onKeyDown(event: KeyboardEvent): void {
  if (!isFocusSearchShortcut(event)) return;
  const handler = handlers[handlers.length - 1];
  if (!handler) return;
  event.preventDefault();
  handler();
}

export function registerSearchShortcut(handler: () => void): () => void {
  handlers.push(handler);
  if (!listening) {
    window.addEventListener("keydown", onKeyDown);
    listening = true;
  }
  return () => {
    const index = handlers.lastIndexOf(handler);
    if (index >= 0) handlers.splice(index, 1);
    if (handlers.length === 0 && listening) {
      window.removeEventListener("keydown", onKeyDown);
      listening = false;
    }
  };
}

/** Focuses the search field that owns the shortcut (the header search). Returns false if none is mounted. */
export function focusSearch(): boolean {
  const handler = handlers[handlers.length - 1];
  if (!handler) return false;
  handler();
  return true;
}
