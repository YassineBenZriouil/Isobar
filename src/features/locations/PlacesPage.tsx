import { ArrowRight, Plus, Search, Star, X } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router";
import { Page } from "@/components/layout/Page";
import { Badge, Button, Card, EmptyState, GhostButton, IconButton } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { GeoLocation } from "@/services/weather/models";
import { useLocations, type SavedLocation } from "@/stores";
import { locationsStore } from "@/stores/locations";
import { ComparePlaces } from "./ComparePlaces";
import { UndoNotice } from "./UndoNotice";
import { UseMyLocationButton } from "./UseMyLocationButton";
import { placeDetail, placeFullName, sortSaved, uniquePlaces } from "./placeLabel";
import { focusSearch, isApplePlatform } from "./shortcuts";
import { useUndo } from "./useUndo";

const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true, focusable: "false" } as const;

export function PlacesPage() {
  const locations = useLocations();
  const { active, saved, recents } = locations;
  const navigate = useNavigate();
  const savedUndo = useUndo();
  const recentsUndo = useUndo();

  const sorted = useMemo(() => sortSaved(saved), [saved]);
  const candidates = useMemo(() => uniquePlaces<GeoLocation>([...sorted, ...recents]), [sorted, recents]);

  const open = (location: GeoLocation) => {
    locations.setActive(location);
    void navigate("/");
  };

  const remove = (place: SavedLocation) => {
    const snapshot = locationsStore.getSnapshot().saved;
    const index = snapshot.findIndex((item) => item.id === place.id);
    locationsStore.update((state) => ({ ...state, saved: state.saved.filter((item) => item.id !== place.id) }));
    savedUndo.offer({
      message: `Removed ${place.name}`,
      undo: () => {
        locationsStore.update((state) => {
          if (state.saved.some((item) => item.id === place.id)) return state;
          const next = [...state.saved];
          next.splice(Math.min(index, next.length), 0, place);
          return { ...state, saved: next };
        });
      },
    });
  };

  const clearRecents = () => {
    const previous = locationsStore.getSnapshot().recents;
    locationsStore.update((state) => ({ ...state, recents: [] }));
    recentsUndo.offer({
      message: `Cleared ${previous.length} recent ${previous.length === 1 ? "place" : "places"}`,
      undo: () => {
        locationsStore.update((state) => ({
          ...state,
          recents: uniquePlaces([...state.recents, ...previous]).slice(0, previous.length),
        }));
      },
    });
  };

  const activeSaved = locations.isSaved(active.id);
  const activeDetail = placeDetail(active);
  const apple = isApplePlatform();
  const shortcutHint = apple ? "⌘K" : "Ctrl K";

  return (
    <Page title="Places" width="dashboard" meta={`${saved.length} saved · ${recents.length} recent`}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        <Card label="Current place" className="md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-title text-text-primary truncate">{active.name}</p>
              {activeDetail !== "" && <p className="text-caption text-text-muted truncate">{activeDetail}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeSaved ? (
                <Badge>Saved</Badge>
              ) : (
                <Button
                  icon={<Plus {...ICON} />}
                  onClick={() => {
                    locations.save(active);
                  }}
                >
                  Save place
                </Button>
              )}
              <GhostButton
                icon={<ArrowRight {...ICON} />}
                onClick={() => {
                  void navigate("/");
                }}
              >
                Open forecast
              </GhostButton>
            </div>
          </div>
          {/* The search field lives in the top bar on every page; this points to it rather than repeating it. */}
          <div className="mt-4 pt-4 border-t border-border-subtle flex flex-wrap items-center gap-3">
            <GhostButton
              icon={<Search {...ICON} />}
              aria-keyshortcuts={apple ? "Meta+K /" : "Control+K /"}
              onClick={() => {
                focusSearch();
              }}
            >
              Add a place
            </GhostButton>
            <UseMyLocationButton align="start" />
            <p className="text-caption text-text-muted basis-full md:basis-auto">
              Search at the top of the page
              <span className="hidden md:inline">
                , or press <kbd className="font-[inherit]">{shortcutHint}</kbd> or{" "}
                <kbd className="font-[inherit]">/</kbd>
              </span>
              .
            </p>
          </div>
        </Card>

        <Card label="Saved places">
          {sorted.length === 0 ? (
            <EmptyState
              title="No saved places yet"
              body="Search for a place at the top of the page, then save it to keep it here."
            />
          ) : (
            <ul className="flex flex-col">
              {sorted.map((place) => (
                <li key={place.id} className="flex items-center gap-1 border-b border-border-subtle last:border-b-0">
                  <PlaceButton place={place} isActive={place.id === active.id} onOpen={open} />
                  <IconButton
                    label={`Favourite ${place.name}`}
                    active={place.favorite}
                    icon={<Star {...ICON} strokeWidth={place.favorite ? 2.4 : 1.6} />}
                    className={place.favorite ? "text-text-secondary" : undefined}
                    onClick={() => {
                      locations.toggleFavorite(place.id);
                    }}
                  />
                  <IconButton
                    label={`Remove ${place.name}`}
                    icon={<X {...ICON} />}
                    onClick={() => {
                      remove(place);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          <UndoNotice entry={savedUndo.entry} onDone={savedUndo.dismiss} onPause={savedUndo.setPaused} />
        </Card>

        <Card
          label="Recent"
          actions={
            recents.length > 0 ? (
              <GhostButton borderless onClick={clearRecents}>
                Clear recents
              </GhostButton>
            ) : undefined
          }
        >
          {recents.length === 0 ? (
            <EmptyState title="No recent places" body="Places you open appear here, most recent first." />
          ) : (
            <ul className="flex flex-col">
              {recents.map((place) => (
                <li key={place.id} className="flex items-center gap-1 border-b border-border-subtle last:border-b-0">
                  <PlaceButton place={place} isActive={place.id === active.id} onOpen={open} />
                  {locations.isSaved(place.id) ? (
                    <span className="px-2 text-caption text-text-muted">Saved</span>
                  ) : (
                    <IconButton
                      label={`Save ${place.name}`}
                      icon={<Plus {...ICON} />}
                      onClick={() => {
                        locations.save(place);
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          <UndoNotice entry={recentsUndo.entry} onDone={recentsUndo.dismiss} onPause={recentsUndo.setPaused} />
        </Card>

        <div className="md:col-span-2 min-w-0">
          <ComparePlaces candidates={candidates} />
        </div>
      </div>
    </Page>
  );
}

/** The row's main target: makes the place active and opens Today. */
function PlaceButton({
  place,
  isActive,
  onOpen,
}: {
  place: GeoLocation;
  isActive: boolean;
  onOpen: (place: GeoLocation) => void;
}) {
  const detail = placeDetail(place);
  return (
    <button
      type="button"
      onClick={() => {
        onOpen(place);
      }}
      aria-label={`Show weather for ${placeFullName(place)}`}
      aria-current={isActive ? "true" : undefined}
      className={cn(
        "flex-1 min-w-0 text-left px-2 -mx-2 py-2 min-h-touch-target md:min-h-control rounded-tab",
        "hover:bg-state-hover active:bg-state-active",
        "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
      )}
    >
      <span className="flex items-center gap-2">
        <span className="text-value text-text-primary truncate">{place.name}</span>
        {isActive && <span className="text-caption text-text-muted shrink-0">Current</span>}
      </span>
      {detail !== "" && <span className="block text-caption text-text-muted truncate">{detail}</span>}
    </button>
  );
}
