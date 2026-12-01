/**
 * localStorage access that never throws (private mode, quota, disabled storage) and a
 * tiny external store for `useSyncExternalStore`. Persisted values are always parsed
 * through a caller-supplied function (Zod in practice); bad data falls back to defaults.
 */

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable or full: the in-memory value still applies for this session.
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** `JSON.parse` that returns `undefined` instead of throwing. */
export function safeJsonParse(raw: string | null): unknown {
  if (raw === null) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed;
  } catch {
    return undefined;
  }
}

export interface PersistedStore<T> {
  getSnapshot: () => T;
  subscribe: (listener: () => void) => () => void;
  set: (next: T) => void;
  update: (updater: (previous: T) => T) => void;
  /** Re-read from storage (used by tests and the cross-tab `storage` event). */
  reload: () => void;
}

export interface PersistedStoreOptions<T> {
  key: string;
  /** Turn the raw stored string (or `null`) into a valid value; must not throw. */
  parse: (raw: string | null) => T;
  serialize: (value: T) => string;
}

export function createPersistedStore<T>({ key, parse, serialize }: PersistedStoreOptions<T>): PersistedStore<T> {
  let value = parse(readStorage(key));
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const listener of listeners) listener();
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      value = parse(readStorage(key));
      emit();
    }
  };

  const set = (next: T) => {
    value = next;
    writeStorage(key, serialize(value));
    emit();
  };

  return {
    getSnapshot: () => value,
    subscribe(listener) {
      if (listeners.size === 0 && typeof window !== "undefined") {
        window.addEventListener("storage", onStorage);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined") {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
    set,
    update(updater) {
      set(updater(value));
    },
    reload() {
      value = parse(readStorage(key));
      emit();
    },
  };
}
