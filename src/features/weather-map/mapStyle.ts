/**
 * Recolours the OpenFreeMap base style (and this app's overlay layers) to YBZ greys.
 *
 * MapLibre styles cannot read CSS variables, so the map reads token values with
 * getComputedStyle (the one sanctioned place JavaScript reads tokens) and rewrites every
 * layer's colours from them. The same pure function runs when the style first loads
 * (`transformStyle`) and when the theme changes (`setStyle` with `diff: true`, which MapLibre
 * turns into paint-property updates without reloading tiles).
 */
import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

export const BASE_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

/** Prefix of every layer and source this app adds on top of the base style. */
export const OVERLAY_PREFIX = "wx-";

export interface MapPalette {
  land: string;
  water: string;
  landcover: string;
  building: string;
  buildingOutline: string;
  roadMinor: string;
  roadMajor: string;
  roadCasing: string;
  rail: string;
  boundary: string;
  labelMajor: string;
  labelMinor: string;
  halo: string;
  ink: string;
  inkMuted: string;
  cloudLow: string;
  cloudHigh: string;
}

/** Which theme slot each map role reads (dist/css/tokens.css; `.light` swaps every value). */
export const PALETTE_TOKENS: Record<keyof MapPalette, `--c-${string}`> = {
  land: "--c-surface-2",
  water: "--c-bg",
  landcover: "--c-hover",
  building: "--c-active",
  buildingOutline: "--c-border-sub",
  roadMinor: "--c-border-sub",
  roadMajor: "--c-border-in",
  roadCasing: "--c-border",
  rail: "--c-border-in",
  boundary: "--c-text-6",
  labelMajor: "--c-text-4",
  labelMinor: "--c-text-5",
  halo: "--c-surface-2",
  ink: "--c-text-1",
  inkMuted: "--c-text-4",
  cloudLow: "--c-border-in",
  cloudHigh: "--c-text-2",
};

/**
 * Reads the palette from token values. Returns null when any token is missing (for example
 * before the stylesheet has loaded), so a caller never paints with an empty colour.
 */
export function readMapPalette(read: (name: string) => string): MapPalette | null {
  const entries = Object.entries(PALETTE_TOKENS).map(([role, token]) => [role, read(token).trim()] as const);
  if (entries.some(([, value]) => value === "")) return null;
  const value = (role: keyof MapPalette) => entries.find(([key]) => key === role)?.[1] ?? "";
  return {
    land: value("land"),
    water: value("water"),
    landcover: value("landcover"),
    building: value("building"),
    buildingOutline: value("buildingOutline"),
    roadMinor: value("roadMinor"),
    roadMajor: value("roadMajor"),
    roadCasing: value("roadCasing"),
    rail: value("rail"),
    boundary: value("boundary"),
    labelMajor: value("labelMajor"),
    labelMinor: value("labelMinor"),
    halo: value("halo"),
    ink: value("ink"),
    inkMuted: value("inkMuted"),
    cloudLow: value("cloudLow"),
    cloudHigh: value("cloudHigh"),
  };
}

/** Reads the palette from the document's current theme. */
export function readDocumentPalette(): MapPalette | null {
  if (typeof document === "undefined") return null;
  const styles = getComputedStyle(document.documentElement);
  return readMapPalette((name) => styles.getPropertyValue(name));
}

const has = (id: string, ...parts: string[]) => parts.some((part) => id.includes(part));

function fillColour(id: string, p: MapPalette): string {
  if (has(id, "water", "ocean")) return p.water;
  if (has(id, "building")) return p.building;
  if (has(id, "aeroway", "road", "pier", "bridge")) return p.roadMinor;
  if (has(id, "residential")) return p.land;
  return p.landcover;
}

function lineColour(id: string, p: MapPalette): string {
  if (has(id, "water", "river", "stream", "canal")) return p.water;
  if (has(id, "boundary", "admin")) return p.boundary;
  if (has(id, "rail", "transit")) return has(id, "dash", "hatch") ? p.land : p.rail;
  if (has(id, "casing")) return p.roadCasing;
  if (has(id, "motorway", "major", "trunk", "primary")) return p.roadMajor;
  return p.roadMinor;
}

function labelColour(id: string, p: MapPalette): string {
  if (has(id, "country", "state", "city", "capital", "continent")) return p.labelMajor;
  return p.labelMinor;
}

/** Symbol layers that only carry icons from the base sprite (shields, one-way arrows): hidden. */
function isIconOnly(id: string): boolean {
  return has(id, "shield", "oneway", "poi");
}

function withoutKey<T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> {
  const rest = { ...value };
  Reflect.deleteProperty(rest, key);
  return rest;
}

/** Overlay layers (radar, grid samples) take their greys from the same palette. */
function recolourOverlay(layer: LayerSpecification, p: MapPalette): LayerSpecification {
  switch (layer.type) {
    case "symbol":
      return {
        ...layer,
        paint: {
          ...layer.paint,
          "text-color": p.ink,
          "text-halo-color": p.halo,
          "text-halo-width": 1.5,
          "text-halo-blur": 0,
          "icon-color": p.ink,
          "icon-halo-color": p.halo,
          "icon-halo-width": 1,
        },
      };
    case "circle":
      if (has(layer.id, "cloud")) {
        return {
          ...layer,
          paint: {
            ...layer.paint,
            "circle-color": ["interpolate", ["linear"], ["coalesce", ["get", "cloud"], 0], 0, p.cloudLow, 100, p.cloudHigh],
            "circle-stroke-color": p.inkMuted,
            "circle-stroke-width": 1,
          },
        };
      }
      return {
        ...layer,
        paint: { ...layer.paint, "circle-color": p.inkMuted, "circle-stroke-color": p.ink, "circle-stroke-width": 1 },
      };
    case "raster":
      // Radar: RainViewer only serves a blue scheme; desaturate it to grey.
      return { ...layer, paint: { ...layer.paint, "raster-saturation": -1 } };
    default:
      return layer;
  }
}

/** One layer in YBZ greys. Unknown layer kinds fall back to neutral greys, never their own colour. */
export function recolourLayer(layer: LayerSpecification, p: MapPalette): LayerSpecification {
  if (layer.id.startsWith(OVERLAY_PREFIX)) return recolourOverlay(layer, p);
  const id = layer.id.toLowerCase();
  switch (layer.type) {
    case "background":
      return { ...layer, paint: { ...withoutKey(layer.paint ?? {}, "background-pattern"), "background-color": p.land } };
    case "fill": {
      const colour = fillColour(id, p);
      const paint = withoutKey(layer.paint ?? {}, "fill-pattern");
      return {
        ...layer,
        paint: {
          ...paint,
          "fill-color": colour,
          ...(paint["fill-outline-color"] !== undefined || has(id, "building")
            ? { "fill-outline-color": has(id, "building") ? p.buildingOutline : colour }
            : {}),
        },
      };
    }
    case "line":
      return {
        ...layer,
        paint: { ...withoutKey(layer.paint ?? {}, "line-pattern"), "line-color": lineColour(id, p) },
      };
    case "symbol": {
      const hidden = isIconOnly(id);
      return {
        ...layer,
        layout: hidden ? { ...layer.layout, visibility: "none" } : layer.layout,
        paint: {
          ...layer.paint,
          "text-color": labelColour(id, p),
          "text-halo-color": p.halo,
          "text-halo-width": 1,
          "text-halo-blur": 0,
          // Sprite icons (town dots, airport glyphs) can carry colour: never draw them.
          "icon-opacity": 0,
        },
      };
    }
    case "fill-extrusion":
      return {
        ...layer,
        paint: { ...withoutKey(layer.paint ?? {}, "fill-extrusion-pattern"), "fill-extrusion-color": p.building },
      };
    case "circle":
      return {
        ...layer,
        paint: { ...layer.paint, "circle-color": p.labelMinor, "circle-stroke-color": p.halo },
      };
    case "heatmap":
      return { ...layer, layout: { ...layer.layout, visibility: "none" } };
    case "hillshade":
      return {
        ...layer,
        paint: {
          ...layer.paint,
          "hillshade-shadow-color": p.roadCasing,
          "hillshade-highlight-color": p.land,
          "hillshade-accent-color": p.roadCasing,
        },
      };
    case "raster":
      return { ...layer, paint: { ...layer.paint, "raster-saturation": -1 } };
    case "color-relief":
      return { ...layer, layout: { ...layer.layout, visibility: "none" } };
    default:
      return layer;
  }
}

export function recolourStyle(style: StyleSpecification, palette: MapPalette): StyleSpecification {
  return { ...style, layers: style.layers.map((layer) => recolourLayer(layer, palette)) };
}

/** Paint properties the recolouring sets. */
export function isColourPaintProperty(name: string): boolean {
  return name.endsWith("-color");
}

/**
 * Every colour literal found in a style's paint values. Used by tests to prove that no colour
 * other than the palette's greys survives recolouring.
 */
export function collectPaintColours(style: StyleSpecification): string[] {
  const colours: string[] = [];
  const visit = (value: unknown) => {
    if (typeof value === "string") {
      colours.push(value);
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    }
  };
  for (const layer of style.layers) {
    if (!("paint" in layer) || layer.paint === undefined) continue;
    for (const [name, value] of Object.entries(layer.paint)) {
      if (isColourPaintProperty(name)) visit(value);
    }
  }
  return colours;
}
