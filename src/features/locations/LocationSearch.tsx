import { Clock, MapPin, Search, Star, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { useOnline } from "@/lib/useOnline";
import { MIN_SEARCH_LENGTH, useLocationSearch } from "@/services/weather/hooks";
import type { GeoLocation } from "@/services/weather/models";
import { useLocations } from "@/stores";
import { placeDetail, placeFullName, uniquePlaces } from "./placeLabel";
import { isApplePlatform, registerSearchShortcut } from "./shortcuts";
import { useDebouncedValue } from "./useDebouncedValue";

export const SEARCH_DEBOUNCE_MS = 250;

export const OFFLINE_SEARCH_MESSAGE = "You're offline. Connect to the internet to search for places.";

export interface LocationSearchProps {
  /** Called after the chosen place has been made active. */
  onSelect?: (location: GeoLocation) => void;
  /** Listen for ⌘K / Ctrl+K and `/` to focus this field. The most recently mounted field wins. */
  shortcut?: boolean;
  /** Accessible name of the field. */
  label?: string;
  placeholder?: string;
  className?: string;
}

interface OptionItem {
  key: string;
  group: "results" | "recent" | "favourites";
  location: GeoLocation;
}

const ICON_PROPS = { size: 16, strokeWidth: 1.75, "aria-hidden": true, focusable: "false" } as const;

/**
 * Place search as a WAI-ARIA combobox: the input keeps focus, the active option is
 * `aria-activedescendant`. Empty and focused, it lists recent and favourite places.
 */
export function LocationSearch({
  onSelect,
  shortcut = true,
  label = "Search places",
  placeholder = "Search places…",
  className,
}: LocationSearchProps) {
  const locations = useLocations();
  const { recents, saved } = locations;
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed, SEARCH_DEBOUNCE_MS);
  const search = useLocationSearch(debounced);
  const online = useOnline();
  const isSearchMode = trimmed.length >= MIN_SEARCH_LENGTH;
  // With networkMode "offlineFirst" a search made offline pauses instead of failing: say so.
  // Cached results for the same query still show.
  const offline =
    isSearchMode && search.data === undefined && (search.fetchStatus === "paused" || !online);
  const pending = isSearchMode && !offline && (debounced !== trimmed || search.isFetching);

  const options = useMemo<OptionItem[]>(() => {
    if (isSearchMode) {
      if (offline) return [];
      if (pending && (search.data ?? []).length === 0) return [];
      if (search.isError) return [];
      return uniquePlaces(search.data ?? []).map((location) => ({
        key: `results-${location.id}`,
        group: "results",
        location,
      }));
    }
    if (trimmed.length > 0) return [];
    // Empty query: Recent first, then Favourites not already listed (favourites-and-recents pattern).
    const recent = uniquePlaces(recents);
    const recentIds = new Set(recent.map((place) => place.id));
    const favourites = saved.filter((place) => place.favorite && !recentIds.has(place.id));
    return [
      ...recent.map((location): OptionItem => ({ key: `recent-${location.id}`, group: "recent", location })),
      ...favourites.map(
        (location): OptionItem => ({ key: `favourites-${location.id}`, group: "favourites", location }),
      ),
    ];
  }, [isSearchMode, offline, pending, search.data, search.isError, trimmed, recents, saved]);

  // With a query the first result is active, so Enter takes it (search pattern).
  const keyedIndex = activeKey === null ? -1 : options.findIndex((option) => option.key === activeKey);
  const activeIndex = keyedIndex >= 0 ? keyedIndex : isSearchMode && options.length > 0 ? 0 : -1;
  const setActiveIndex = (index: number) => {
    setActiveKey(options[index]?.key ?? null);
  };

  useEffect(() => {
    if (!shortcut) return;
    return registerSearchShortcut(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
      setOpen(true);
    });
  }, [shortcut]);

  const favouriteIds = useMemo(() => new Set(saved.filter((p) => p.favorite).map((p) => p.id)), [saved]);

  const choose = (location: GeoLocation) => {
    locations.setActive(location);
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
    onSelect?.(location);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const count = options.length;
    switch (event.key) {
      case "ArrowDown": {
        event.preventDefault();
        if (!open) {
          setOpen(true);
          setActiveIndex(count > 0 ? 0 : -1);
          return;
        }
        if (count > 0) setActiveIndex((activeIndex + 1) % count);
        return;
      }
      case "ArrowUp": {
        event.preventDefault();
        if (!open) {
          setOpen(true);
          setActiveIndex(count > 0 ? count - 1 : -1);
          return;
        }
        if (count > 0) setActiveIndex(activeIndex <= 0 ? count - 1 : activeIndex - 1);
        return;
      }
      case "Enter": {
        const option = open ? options[activeIndex] : undefined;
        if (option) {
          event.preventDefault();
          choose(option.location);
        }
        return;
      }
      case "Escape": {
        if (open && (count > 0 || trimmed.length > 0)) {
          event.preventDefault();
          setOpen(false);
          setActiveIndex(-1);
        } else if (query !== "") {
          event.preventDefault();
          setQuery("");
        }
        return;
      }
      case "Tab":
        setOpen(false);
        return;
    }
  };

  // What the popup says besides options.
  let message: { text: string; tone: "muted" | "error" } | null = null;
  if (trimmed.length > 0 && !isSearchMode) {
    message = { text: `Type at least ${MIN_SEARCH_LENGTH} characters.`, tone: "muted" };
  } else if (isSearchMode && options.length === 0) {
    if (offline) message = { text: OFFLINE_SEARCH_MESSAGE, tone: "muted" };
    else if (pending) message = { text: "Searching…", tone: "muted" };
    else if (search.isError) {
      message = { text: "Couldn't search places. Check your connection and try again.", tone: "error" };
    } else if (search.data !== undefined) {
      message = {
        text: `No places match "${trimmed}". Check the spelling or try a nearby city.`,
        tone: "muted",
      };
    }
  } else if (!isSearchMode && options.length === 0) {
    message = { text: "Recent and favourite places appear here. Type a place name to search.", tone: "muted" };
  }

  const expanded = open && (options.length > 0 || message !== null);
  const activeOption = expanded ? options[activeIndex] : undefined;

  const announcement = !open
    ? ""
    : offline
      ? OFFLINE_SEARCH_MESSAGE
      : isSearchMode && !pending && !search.isError && search.data !== undefined
      ? options.length === 0
        ? "No places found."
        : `${options.length} ${options.length === 1 ? "place" : "places"} found.`
      : "";

  const apple = isApplePlatform();
  const groups: { id: OptionItem["group"]; title: string | null }[] = isSearchMode
    ? [{ id: "results", title: null }]
    : [
        { id: "recent", title: "Recent" },
        { id: "favourites", title: "Favourites" },
      ];

  return (
    <div
      ref={rootRef}
      className={cn("relative w-full min-w-0", className)}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Search
        {...ICON_PROPS}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
      />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listboxId}
        aria-activedescendant={activeOption ? optionId(activeIndex) : undefined}
        aria-keyshortcuts={shortcut ? (apple ? "Meta+K /" : "Control+K /") : undefined}
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveKey(null);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onClick={() => {
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={cn(
          "w-full min-w-0 bg-bg-recessed text-text-primary text-input border border-border-input rounded-control",
          "pl-9 py-[0.45rem] min-h-touch-target md:min-h-control placeholder:text-text-placeholder",
          query !== "" ? "pr-12 md:pr-10" : shortcut ? "pr-3 md:pr-12" : "pr-3",
          "outline-none focus:border-focus-ring",
          "transition-colors duration-(--ybz-motion-duration-focus) ease-standard",
          "selection:bg-selection-bg selection:text-selection-text",
        )}
      />
      {query !== "" ? (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onClick={() => {
            setQuery("");
            inputRef.current?.focus();
          }}
          className={cn(
            "absolute right-0 md:right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center",
            "size-touch-target md:size-8 rounded-tab text-text-muted hover:text-text-primary hover:bg-state-hover",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
          )}
        >
          <X {...ICON_PROPS} />
        </button>
      ) : (
        shortcut && (
          <kbd
            aria-hidden="true"
            className="hidden md:inline-flex absolute right-2 top-1/2 -translate-y-1/2 h-5 items-center px-1.5 rounded-chip border border-border-input text-micro font-medium tracking-normal text-text-muted pointer-events-none font-[inherit]"
          >
            {apple ? "⌘K" : "Ctrl K"}
          </kbd>
        )
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div
        className={cn(
          "absolute left-0 right-0 top-full mt-1 z-50 bg-surface-chrome border border-border-input rounded-control",
          "max-h-[min(24rem,60dvh)] overflow-y-auto py-1",
          !expanded && "hidden",
        )}
      >
        <ul id={listboxId} role="listbox" aria-label={isSearchMode ? "Places" : "Recent and favourite places"}>
          {groups.map((group) => {
            const items = options
              .map((option, index) => ({ option, index }))
              .filter(({ option }) => option.group === group.id);
            if (items.length === 0) return null;
            const headingId = `${baseId}-group-${group.id}`;
            return (
              <li key={group.id} role="presentation">
                {group.title !== null && (
                  <div id={headingId} role="presentation" className="px-3 pt-2 pb-1 text-label uppercase text-text-muted">
                    {group.title}
                  </div>
                )}
                <ul role="group" aria-labelledby={group.title !== null ? headingId : undefined}>
                  {items.map(({ option, index }) => {
                    const active = index === activeIndex;
                    const detail = placeDetail(option.location);
                    const Icon =
                      option.group === "recent" ? Clock : option.group === "favourites" ? Star : MapPin;
                    return (
                      <li
                        key={option.key}
                        id={optionId(index)}
                        role="option"
                        aria-selected={active}
                        aria-label={placeFullName(option.location)}
                        onMouseDown={(event) => {
                          // Keep focus in the input.
                          event.preventDefault();
                        }}
                        onMouseMove={() => {
                          if (!active) setActiveIndex(index);
                        }}
                        onClick={() => {
                          choose(option.location);
                        }}
                        className={cn(
                          "flex items-center gap-3 mx-1 px-2 rounded-tab cursor-pointer min-h-touch-target md:min-h-control",
                          active ? "bg-state-active" : "hover:bg-state-hover",
                        )}
                      >
                        <Icon {...ICON_PROPS} className="shrink-0 text-text-muted" />
                        <span className="min-w-0 flex-1 py-1">
                          <span className="block truncate text-value text-text-primary">{option.location.name}</span>
                          {detail !== "" && (
                            <span
                              className={cn(
                                "block truncate text-caption",
                                active ? "text-text-secondary" : "text-text-muted",
                              )}
                            >
                              {detail}
                            </span>
                          )}
                        </span>
                        {favouriteIds.has(option.location.id) && option.group !== "favourites" && (
                          <Star {...ICON_PROPS} size={14} className="shrink-0 text-text-secondary" />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
        {message !== null && (
          <p
            role={message.tone === "error" ? "alert" : undefined}
            className={cn(
              "px-3 py-2 text-body",
              message.tone === "error" ? "text-error-text" : "text-text-muted",
            )}
          >
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
