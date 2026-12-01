import "maplibre-gl/dist/maplibre-gl.css";
import "./weatherMap.css";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import {
  GeoJSONSource,
  MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type LayerSpecification,
  type StyleSpecification,
} from "maplibre-gl";
import { Crosshair, List, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Page } from "@/components/layout/Page";
import {
  Button,
  ErrorState,
  GhostButton,
  IconButton,
  LoadingNotice,
  SegmentedControl,
  Select,
  SourceNote,
} from "@/components/ui";
import { formatCoordinates, formatTime } from "@/lib/format";
import { useMapGrid, useRadarFrames } from "@/services/weather/hooks";
import type { GeoLocation, MapBounds, RadarFrame } from "@/services/weather/models";
import { useLocations, usePreferences, useTheme } from "@/stores";
import { locationsStore } from "@/stores/locations";
import {
  LABEL_PROPERTY,
  MAP_LAYERS,
  arrowImage,
  gridToGeoJSON,
  isGridLayer,
  toMapBounds,
  valuesInView,
  type MapLayerId,
} from "./gridFeatures";
import {
  BASE_STYLE_URL,
  readDocumentPalette,
  recolourLayer,
  recolourStyle,
  type MapPalette,
} from "./mapStyle";
import {
  RADAR_FRAME_MS,
  RADAR_OPACITY,
  displayedFrame,
  minutesAgo,
  nextFrame,
  prefersReducedMotion,
  radarLayerId,
  supportsWebGL,
  viewerTimeZone,
} from "./radar";

const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true, focusable: "false" } as const;
const INITIAL_ZOOM = 6;
const MOVE_DEBOUNCE_MS = 600;
const GRID_SOURCE = "wx-grid";
const ARROW_IMAGE = "wx-arrow";
const GRID_LAYER_IDS = ["wx-grid-cloud", "wx-grid-precip", "wx-grid-arrow", "wx-grid-label"] as const;

const NO_FRAMES: RadarFrame[] = [];

type MapStatus = "loading" | "ready" | "webgl-error" | "style-error";

interface PickedPoint {
  latitude: number;
  longitude: number;
}

/** Grid overlay layers, before recolouring. All start hidden. */
function gridLayerDefinitions(): LayerSpecification[] {
  return [
    {
      id: "wx-grid-cloud",
      type: "circle",
      source: GRID_SOURCE,
      filter: ["==", ["get", "hasCloud"], true],
      layout: { visibility: "none" },
      paint: { "circle-radius": 14, "circle-opacity": 0.9 },
    },
    {
      id: "wx-grid-precip",
      type: "circle",
      source: GRID_SOURCE,
      filter: [">", ["coalesce", ["get", "precipitation"], 0], 0],
      layout: { visibility: "none" },
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["get", "precipitation"], 0, 2, 1, 5, 5, 9, 20, 14],
        "circle-opacity": 0.6,
      },
    },
    {
      id: "wx-grid-arrow",
      type: "symbol",
      source: GRID_SOURCE,
      filter: ["==", ["get", "hasWind"], true],
      layout: {
        visibility: "none",
        "icon-image": ARROW_IMAGE,
        "icon-size": 0.75,
        "icon-rotate": ["coalesce", ["get", "windRotation"], 0],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
      },
    },
    {
      id: "wx-grid-label",
      type: "symbol",
      source: GRID_SOURCE,
      layout: {
        visibility: "none",
        "text-field": ["get", LABEL_PROPERTY.temperature],
        "text-font": ["Noto Sans Regular"],
        "text-size": 13,
        "text-allow-overlap": false,
      },
    },
  ];
}

function firstSymbolLayerId(style: StyleSpecification): string | undefined {
  return style.layers.find((layer) => layer.type === "symbol" && !layer.id.startsWith("wx-"))?.id;
}

function selectedPoint({ latitude, longitude }: PickedPoint): GeoLocation {
  const lat = Math.round(latitude * 100) / 100;
  const lon = Math.round(longitude * 100) / 100;
  return {
    id: `geo:${lat.toFixed(2)},${lon.toFixed(2)}`,
    name: "Selected point",
    admin1: null,
    country: null,
    countryCode: null,
    latitude: lat,
    longitude: lon,
    timezone: null,
    source: "search",
  };
}

export function WeatherMapPage() {
  const locations = useLocations();
  const { active } = locations;
  const { preferences } = usePreferences();
  const { effectiveTheme } = useTheme();

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const paletteRef = useRef<MapPalette | null>(null);
  const activeMarkerRef = useRef<Marker | null>(null);
  const pickedMarkerRef = useRef<Marker | null>(null);

  const [webglSupported] = useState(supportsWebGL);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<MapStatus>(webglSupported ? "loading" : "webgl-error");
  const [layer, setLayer] = useState<MapLayerId>("radar");
  const [viewBounds, setViewBounds] = useState<MapBounds | null>(null);
  const [requestBounds, setRequestBounds] = useState<MapBounds | null>(null);
  const [picked, setPicked] = useState<PickedPoint | null>(null);
  const [showList, setShowList] = useState(false);
  const [radarTileError, setRadarTileError] = useState(false);
  const [chosenFrame, setChosenFrame] = useState<number | null>(null);
  // Paused on load: playback fetches every frame's tiles, and RainViewer asks clients not to hammer it.
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const ready = status === "ready";
  const gridLayer = isGridLayer(layer) ? layer : null;
  const grid = useMapGrid(requestBounds, gridLayer !== null && ready);
  const radar = useRadarFrames();
  const frames = radar.data?.frames ?? NO_FRAMES;
  const frameIndex = displayedFrame(chosenFrame, frames.length);
  const frame = frames[frameIndex];

  // At most one grid request in flight: the next bounds are committed only once the
  // current request has settled (adjusting state during render, not in an effect).
  if (!grid.isFetching && viewBounds !== requestBounds) {
    setRequestBounds(viewBounds);
  }

  /* ---- Create the map ------------------------------------------------------------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !webglSupported) return;
    paletteRef.current = readDocumentPalette();
    const start = locationsStore.getSnapshot().active;

    // MapLibre 6 resolves its worker relative to its own module, which Vite's dependency
    // pre-bundling moves. Point it at the worker file explicitly (Vite serves or emits it).
    setWorkerUrl(maplibreWorkerUrl);

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container,
        style: BASE_STYLE_URL,
        transformStyle: (_previous, next) => {
          const palette = paletteRef.current;
          return palette === null ? next : recolourStyle(next, palette);
        },
        center: [start.longitude, start.latitude],
        zoom: INITIAL_ZOOM,
        minZoom: 1,
        maxZoom: 14,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: { compact: true },
        fadeDuration: 0,
        locale: {
          "Map.Title": "Weather map. Arrow keys pan, plus and minus zoom.",
          "NavigationControl.ZoomIn": "Zoom in",
          "NavigationControl.ZoomOut": "Zoom out",
        },
      });
    } catch {
      // WebGL context creation failed after all.
      const timer = window.setTimeout(() => {
        setStatus("webgl-error");
      }, 0);
      return () => {
        window.clearTimeout(timer);
      };
    }
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.touchZoomRotate.disableRotation();

    let styleLoaded = false;
    let moveTimer: number | undefined;
    const commitBounds = () => {
      setViewBounds(toMapBounds(map.getBounds()));
    };

    map.on("style.load", () => {
      styleLoaded = true;
    });
    map.on("load", () => {
      const palette = paletteRef.current;
      map.addImage(ARROW_IMAGE, arrowImage(), { sdf: true });
      map.addSource(GRID_SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      for (const definition of gridLayerDefinitions()) {
        map.addLayer(palette === null ? definition : recolourLayer(definition, palette));
      }
      setStatus("ready");
      commitBounds();
    });
    map.on("error", (event) => {
      const sourceId = "sourceId" in event && typeof event.sourceId === "string" ? event.sourceId : null;
      if (sourceId?.startsWith("wx-radar")) {
        // Usually RainViewer limiting requests (a 429 the browser reports as a CORS failure).
        // Stop playback so the map doesn't keep asking for more frames.
        setRadarTileError(true);
        setPlaying(false);
      } else if (!styleLoaded && sourceId === null) {
        setStatus("style-error");
      }
    });
    map.on("webglcontextlost", () => {
      setStatus("webgl-error");
    });
    map.on("moveend", () => {
      window.clearTimeout(moveTimer);
      moveTimer = window.setTimeout(commitBounds, MOVE_DEBOUNCE_MS);
    });
    map.on("click", (event) => {
      setPicked({ latitude: event.lngLat.lat, longitude: event.lngLat.lng });
    });

    return () => {
      window.clearTimeout(moveTimer);
      activeMarkerRef.current = null;
      pickedMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [webglSupported, attempt]);

  /* ---- Theme: re-read the tokens and repaint every colour ---------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const frameId = window.requestAnimationFrame(() => {
      const palette = readDocumentPalette();
      if (palette === null) return;
      paletteRef.current = palette;
      map.setStyle(recolourStyle(map.getStyle(), palette), { diff: true });
    });
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [effectiveTheme, ready]);

  /* ---- Active place: marker, and fly there when it changes --------------------------- */
  const firstFly = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const center: [number, number] = [active.longitude, active.latitude];
    if (activeMarkerRef.current === null) {
      const element = document.createElement("div");
      element.className = "wx-marker";
      // Not interactive: an image with a name (aria-label on a role-less div is prohibited).
      element.setAttribute("role", "img");
      activeMarkerRef.current = new Marker({ element }).setLngLat(center).addTo(map);
    }
    const marker = activeMarkerRef.current;
    marker.setLngLat(center);
    marker.getElement().setAttribute("aria-label", `Active place: ${active.name}`);
    marker.getElement().setAttribute("title", active.name);
    if (firstFly.current) {
      firstFly.current = false;
      return;
    }
    const zoom = Math.max(map.getZoom(), INITIAL_ZOOM);
    if (prefersReducedMotion()) map.jumpTo({ center, zoom });
    else map.flyTo({ center, zoom, essential: false });
  }, [active.id, active.latitude, active.longitude, active.name, ready]);

  /* ---- Picked point marker ---------------------------------------------------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (picked === null) {
      pickedMarkerRef.current?.remove();
      pickedMarkerRef.current = null;
      return;
    }
    if (pickedMarkerRef.current === null) {
      const element = document.createElement("div");
      element.className = "wx-marker-picked";
      element.setAttribute("aria-hidden", "true");
      pickedMarkerRef.current = new Marker({ element });
    }
    pickedMarkerRef.current.setLngLat([picked.longitude, picked.latitude]).addTo(map);
  }, [picked, ready]);

  /* ---- Grid overlay: data and which symbols show ------------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const source = map.getSource<GeoJSONSource>(GRID_SOURCE);
    void source?.setData(gridToGeoJSON(grid.data?.samples ?? [], preferences));
  }, [grid.data, preferences, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const visible: Record<(typeof GRID_LAYER_IDS)[number], boolean> = {
      "wx-grid-cloud": gridLayer === "cloud",
      "wx-grid-precip": gridLayer === "precipitation",
      "wx-grid-arrow": gridLayer === "wind",
      "wx-grid-label": gridLayer !== null,
    };
    for (const id of GRID_LAYER_IDS) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible[id] ? "visible" : "none");
    }
    if (gridLayer !== null && map.getLayer("wx-grid-label")) {
      map.setLayoutProperty("wx-grid-label", "text-field", ["get", LABEL_PROPERTY[gridLayer]]);
      map.setLayoutProperty(
        "wx-grid-label",
        "text-offset",
        gridLayer === "wind" || gridLayer === "precipitation" ? [0, 1.5] : [0, 0],
      );
    }
  }, [gridLayer, ready]);

  /* ---- Radar frames: one raster layer per frame, created when first shown ------------- */
  const tileSize = radar.data?.tileSize ?? 256;
  const radarMaxZoom = radar.data?.maxZoom ?? 7;
  const radarAttribution = radar.data?.provenance;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const wanted = new Set(frames.map((item) => radarLayerId(item.time)));
    // Drop frames that aged out of the list.
    for (const styleLayer of map.getStyle().layers) {
      if (styleLayer.id.startsWith("wx-radar-") && !wanted.has(styleLayer.id)) {
        map.removeLayer(styleLayer.id);
        if (map.getSource(styleLayer.id)) map.removeSource(styleLayer.id);
      }
    }
    const showRadar = layer === "radar" && frame !== undefined;
    const preload = playing && frames.length > 1 ? frames[nextFrame(frameIndex, frames.length)] : undefined;
    for (const target of showRadar ? [frame, preload] : []) {
      if (target === undefined || map.getLayer(radarLayerId(target.time))) continue;
      const id = radarLayerId(target.time);
      map.addSource(id, {
        type: "raster",
        tiles: [target.tileUrl],
        tileSize,
        maxzoom: radarMaxZoom,
        attribution: radarAttribution
          ? `<a href="${radarAttribution.attributionUrl}" target="_blank" rel="noreferrer">${radarAttribution.attribution}</a>`
          : undefined,
      });
      map.addLayer(
        {
          id,
          type: "raster",
          source: id,
          paint: {
            "raster-opacity": 0,
            "raster-saturation": -1,
            "raster-contrast": 0.15,
            "raster-fade-duration": 0,
          },
        },
        firstSymbolLayerId(map.getStyle()),
      );
    }
    // MapLibre loads tiles for every *visible* layer, even at opacity 0, on every pan, zoom and
    // fly. Keep only the shown frame visible, plus the next one while playing so playback has
    // its tiles ready. Every other frame is `none`, so it costs no requests.
    const upcoming = playing && frames.length > 1 ? frames[nextFrame(frameIndex, frames.length)] : undefined;
    for (const item of frames) {
      const id = radarLayerId(item.time);
      if (!map.getLayer(id)) continue;
      const isCurrent = showRadar && item.time === frame.time;
      const isUpcoming = showRadar && upcoming !== undefined && item.time === upcoming.time;
      map.setLayoutProperty(id, "visibility", isCurrent || isUpcoming ? "visible" : "none");
      map.setPaintProperty(id, "raster-opacity", isCurrent ? RADAR_OPACITY : 0);
    }
  }, [frames, frame, frameIndex, playing, layer, ready, tileSize, radarMaxZoom, radarAttribution]);

  /* ---- Radar playback ---------------------------------------------------------------- */
  useEffect(() => {
    if (!playing || layer !== "radar" || frames.length < 2) return;
    const count = frames.length;
    const timer = window.setInterval(() => {
      setChosenFrame((current) => nextFrame(displayedFrame(current, count), count));
    }, RADAR_FRAME_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [playing, layer, frames.length]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 60_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const pickMapCentre = () => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    setPicked({ latitude: center.lat, longitude: center.lng });
  };

  const radarZone = active.timezone ?? viewerTimeZone();
  const listRows = gridLayer !== null && grid.data ? valuesInView(grid.data.samples, gridLayer, preferences) : [];
  const layerLabel = MAP_LAYERS.find((option) => option.value === layer)?.label ?? "";

  if (status === "webgl-error") {
    return (
      <Page title="Map" width="full">
        <ErrorState
          title="The map can't be shown in this browser."
          body="It needs WebGL, which is turned off or not supported here. Turn on hardware acceleration in your browser settings and reload. The Today page works without it."
        />
      </Page>
    );
  }

  return (
    <Page title="Map" width="full" meta={`Centred on ${active.name}`}>
      <div className="flex flex-col gap-3">
        {/* Toolbar */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="hidden md:block">
            <SegmentedControl
              label="Map layer"
              options={MAP_LAYERS}
              value={layer}
              onChange={setLayer}
            />
          </div>
          <Select
            className="md:hidden flex-1 min-w-40"
            label="Map layer"
            hideLabel
            value={layer}
            onChange={(event) => {
              const next = MAP_LAYERS.find((option) => option.value === event.target.value);
              if (next) setLayer(next.value);
            }}
          >
            {MAP_LAYERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <GhostButton
            className="ml-auto max-md:size-touch-target max-md:px-0"
            icon={<Crosshair {...ICON} />}
            onClick={pickMapCentre}
            disabled={!ready}
            title="Pick map centre"
          >
            <span className="max-md:sr-only">Pick map centre</span>
          </GhostButton>
        </div>

        {layer === "radar" && (
          <RadarControls
            frames={frames.map((item) => item.time)}
            index={frameIndex}
            playing={playing}
            loading={radar.isPending}
            error={radar.isError}
            tileError={radarTileError}
            onRetry={() => {
              setRadarTileError(false);
              void radar.refetch();
            }}
            onPlayToggle={() => {
              setPlaying((value) => !value);
            }}
            onScrub={(index) => {
              setPlaying(false);
              setChosenFrame(index);
            }}
            timeLabel={frame ? formatTime(frame.time, radarZone, preferences) : null}
            agoLabel={frame ? minutesAgo(frame.time, now) : null}
          />
        )}

        {/* Map */}
        <div className="wx-map relative w-full h-[60dvh] min-h-80 md:h-[calc(100dvh-18rem)] md:min-h-[26rem] bg-surface-card border border-border-subtle rounded-card-mobile md:rounded-card overflow-hidden">
          {/* MapLibre adds .maplibregl-map (position: relative) and a focusable, named canvas. */}
          <div ref={containerRef} className="h-full w-full" />
          {status === "loading" && (
            <div className="absolute left-3 top-3">
              <LoadingNotice className="bg-surface-chrome border border-border-subtle rounded-tab px-2 py-1">
                Loading map…
              </LoadingNotice>
            </div>
          )}
          {status === "style-error" && (
            <div className="absolute inset-0 flex items-start p-card-padding-mobile md:p-card-padding bg-surface-card">
              <ErrorState
                title="Couldn't load the base map."
                body="Check your connection and try again."
                onRetry={() => {
                  setStatus("loading");
                  setAttempt((value) => value + 1);
                }}
              />
            </div>
          )}
          {picked !== null && ready && (
            <div className="absolute left-2 right-2 bottom-10 md:left-3 md:right-auto md:bottom-3 md:max-w-panel bg-surface-chrome border border-border-input rounded-control p-3 flex flex-wrap items-center gap-3">
              <p className="text-body text-text-secondary tabular-nums min-w-0 flex-1">
                {formatCoordinates(picked.latitude, picked.longitude)}
              </p>
              <Button
                onClick={() => {
                  locations.setActive(selectedPoint(picked));
                  setPicked(null);
                }}
              >
                Show weather here
              </Button>
              <IconButton
                label="Close"
                icon={<X {...ICON} />}
                onClick={() => {
                  setPicked(null);
                }}
              />
            </div>
          )}
        </div>

        {/* Explanation, attribution and the text alternative */}
        <div className="flex flex-col gap-2">
          {gridLayer !== null ? (
            <>
              <p className="text-caption text-text-muted max-w-panel-wide">
                Values are sampled at up to 40 points in view from Open-Meteo and refresh when you move the map.
                {gridLayer === "wind" && " Arrows point where the wind is blowing."}
                {gridLayer === "cloud" && " Lighter circles mean more cloud."}
                {gridLayer === "precipitation" && " Larger circles mean more precipitation in the last hour; no circle means none."}
              </p>
              {grid.isError && !grid.isFetching && (
                <ErrorState
                  title="Couldn't load map values."
                  body="Check your connection and try again."
                  onRetry={() => {
                    void grid.refetch();
                  }}
                />
              )}
              <p className="sr-only" aria-live="polite">
                {grid.isFetching ? "Loading values in view…" : ""}
              </p>
              {grid.isFetching && <p className="text-caption text-text-muted">Loading values in view…</p>}
              {grid.data && <SourceNote provenance={grid.data.provenance} />}
            </>
          ) : (
            radar.data && <SourceNote provenance={radar.data.provenance} />
          )}
          <p className="text-caption text-text-muted">
            Click or tap the map to get the weather for that point. Base map by OpenFreeMap, map data from
            OpenStreetMap contributors (see the map's attribution button).
          </p>
          {gridLayer !== null && (
            <div>
              <GhostButton
                icon={<List {...ICON} />}
                aria-expanded={showList}
                aria-controls="wx-values-list"
                onClick={() => {
                  setShowList((value) => !value);
                }}
              >
                {showList ? "Hide values list" : "Show values as a list"}
              </GhostButton>
              {showList && (
                <div id="wx-values-list" className="mt-3 max-w-panel-wide">
                  {listRows.length === 0 ? (
                    <p className="text-body text-text-muted">
                      {grid.isFetching ? "Loading values in view…" : "No values in view yet."}
                    </p>
                  ) : (
                    <table className="w-full text-body text-text-secondary tabular-nums">
                      <caption className="sr-only">{layerLabel} at sampled points in view</caption>
                      <thead>
                        <tr className="border-b border-border-subtle">
                          <th scope="col" className="text-left text-label uppercase text-text-muted py-2 pr-3">
                            Point
                          </th>
                          <th scope="col" className="text-right text-label uppercase text-text-muted py-2 pl-3">
                            {layerLabel}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {listRows.map((row) => (
                          <tr key={row.key} className="border-b border-border-subtle last:border-b-0">
                            <td className="py-2 pr-3">{row.place}</td>
                            <td className="py-2 pl-3 text-right">{row.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}

interface RadarControlsProps {
  frames: number[];
  index: number;
  playing: boolean;
  loading: boolean;
  error: boolean;
  tileError: boolean;
  timeLabel: string | null;
  agoLabel: string | null;
  onPlayToggle: () => void;
  onScrub: (index: number) => void;
  onRetry: () => void;
}

function RadarControls({
  frames,
  index,
  playing,
  loading,
  error,
  tileError,
  timeLabel,
  agoLabel,
  onPlayToggle,
  onScrub,
  onRetry,
}: RadarControlsProps) {
  if (error) {
    return (
      <ErrorState title="Couldn't load radar." body="Check your connection and try again." onRetry={onRetry} />
    );
  }
  if (loading) return <LoadingNotice>Loading radar…</LoadingNotice>;
  if (frames.length === 0) {
    return <p className="text-body text-text-muted">No radar frames are available right now.</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-3">
        <IconButton
          bordered
          label={playing ? "Pause radar" : "Play radar"}
          icon={playing ? <Pause {...ICON} /> : <Play {...ICON} />}
          onClick={onPlayToggle}
        />
        <p className="text-body text-text-secondary tabular-nums" aria-live={playing ? "off" : "polite"}>
          Radar, past 2 hours
          {timeLabel !== null && (
            <>
              {" · "}
              <span className="text-text-primary">{timeLabel}</span>
              {agoLabel !== null && <span className="text-text-muted"> ({agoLabel})</span>}
            </>
          )}
        </p>
      </div>
      <input
        type="range"
        min={0}
        max={frames.length - 1}
        step={1}
        value={index}
        aria-label="Radar time"
        aria-valuetext={timeLabel ?? undefined}
        onChange={(event) => {
          onScrub(Number(event.target.value));
        }}
        className="w-full md:max-w-panel-wide min-h-touch-target md:min-h-control accent-text-primary cursor-pointer"
      />
      {tileError && (
        <p className="text-caption text-error-text">
          Some radar images couldn't load, so playback is paused. RainViewer may be limiting requests from
          this connection; try again in a few minutes.{" "}
          <button
            type="button"
            className="inline-flex items-center min-h-touch-target md:min-h-0 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            onClick={onRetry}
          >
            Try again
          </button>
        </p>
      )}
    </div>
  );
}
