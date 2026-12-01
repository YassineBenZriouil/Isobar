import type { LayerSpecification } from "maplibre-gl";
import {
  PALETTE_TOKENS,
  collectPaintColours,
  readMapPalette,
  recolourLayer,
  recolourStyle,
  type MapPalette,
} from "./mapStyle";
import { positronSample } from "./positronFixture";

/** Distinct grey per theme slot, so tests can tell which slot a colour came from. */
const TOKEN_VALUES: Record<string, string> = {
  "--c-bg": "rgb(0, 0, 0)",
  "--c-surface-2": "rgb(17, 17, 17)",
  "--c-hover": "rgb(20, 20, 20)",
  "--c-active": "rgb(26, 26, 26)",
  "--c-border": "rgb(27, 27, 27)",
  "--c-border-sub": "rgb(30, 30, 30)",
  "--c-border-in": "rgb(42, 42, 42)",
  "--c-text-6": "rgb(74, 74, 74)",
  "--c-text-5": "rgb(110, 110, 110)",
  "--c-text-4": "rgb(138, 138, 138)",
  "--c-text-2": "rgb(199, 199, 199)",
  "--c-text-1": "rgb(255, 255, 255)",
};

function palette(): MapPalette {
  const result = readMapPalette((name) => `  ${TOKEN_VALUES[name] ?? ""}  `);
  if (result === null) throw new Error("palette missing");
  return result;
}

const isColourLiteral = (value: string) => /^(#|rgb|hsl)/i.test(value);

function layer(id: string, style = recolourStyle(positronSample, palette())): LayerSpecification {
  const found = style.layers.find((item) => item.id === id);
  if (!found) throw new Error(`no layer ${id}`);
  return found;
}

describe("readMapPalette", () => {
  it("reads each role from its theme token, trimmed", () => {
    const p = palette();
    expect(p.land).toBe(TOKEN_VALUES["--c-surface-2"]);
    expect(p.water).toBe(TOKEN_VALUES["--c-bg"]);
    expect(p.ink).toBe(TOKEN_VALUES["--c-text-1"]);
    expect(Object.values(PALETTE_TOKENS).every((token) => token.startsWith("--c-"))).toBe(true);
  });

  it("returns null when a token is missing", () => {
    expect(readMapPalette((name) => (name === "--c-bg" ? "" : "rgb(1, 1, 1)"))).toBeNull();
  });
});

describe("recolourStyle", () => {
  it("leaves no colour from the published style: every colour is a palette grey", () => {
    const p = palette();
    const allowed = new Set(Object.values(p));
    const before = collectPaintColours(positronSample).filter(isColourLiteral);
    expect(before.some((colour) => !allowed.has(colour))).toBe(true);

    const after = collectPaintColours(recolourStyle(positronSample, p)).filter(isColourLiteral);
    expect(after.length).toBeGreaterThan(0);
    expect(after.filter((colour) => !allowed.has(colour))).toEqual([]);
  });

  it("maps layers to roles", () => {
    const p = palette();
    expect(layer("background")).toMatchObject({ paint: { "background-color": p.land } });
    expect(layer("water")).toMatchObject({ paint: { "fill-color": p.water } });
    expect(layer("building")).toMatchObject({ paint: { "fill-color": p.building, "fill-outline-color": p.buildingOutline } });
    expect(layer("highway_major_casing")).toMatchObject({ paint: { "line-color": p.roadCasing } });
    expect(layer("highway_motorway_inner")).toMatchObject({ paint: { "line-color": p.roadMajor } });
    expect(layer("boundary_2")).toMatchObject({ paint: { "line-color": p.boundary } });
    expect(layer("label_city")).toMatchObject({ paint: { "text-color": p.labelMajor, "text-halo-color": p.halo } });
    expect(layer("highway-name-major")).toMatchObject({ paint: { "text-color": p.labelMinor } });
  });

  it("keeps non-colour paint such as opacity and width", () => {
    const original = positronSample.layers.find((item) => item.id === "highway_minor");
    const recoloured = layer("highway_minor");
    expect(original?.type).toBe("line");
    if (original?.type !== "line" || recoloured.type !== "line") return;
    expect(recoloured.paint?.["line-width"]).toEqual(original.paint?.["line-width"]);
    expect(recoloured.paint?.["line-opacity"]).toEqual(original.paint?.["line-opacity"]);
  });

  it("hides sprite icons, which can carry colour", () => {
    expect(layer("highway-shield-non-us").layout).toMatchObject({ visibility: "none" });
    expect(layer("dark_road_oneway").layout).toMatchObject({ visibility: "none" });
    expect(layer("airport")).toMatchObject({ paint: { "icon-opacity": 0 } });
  });

  it("drops fill patterns (textured sprites)", () => {
    const wood = layer("dark_landcover_wood");
    expect(wood.type).toBe("fill");
    if (wood.type !== "fill") return;
    expect(wood.paint).not.toHaveProperty("fill-pattern");
    expect(wood.paint?.["fill-color"]).toBe(palette().landcover);
  });

  it("is idempotent and recolours for another theme", () => {
    const dark = palette();
    const light: MapPalette = { ...dark, land: "rgb(250, 250, 250)", water: "rgb(245, 245, 247)" };
    const once = recolourStyle(positronSample, dark);
    expect(recolourStyle(once, dark)).toEqual(once);
    const switched = recolourStyle(once, light);
    expect(layer("background", switched)).toMatchObject({ paint: { "background-color": light.land } });
    expect(layer("water", switched)).toMatchObject({ paint: { "fill-color": light.water } });
  });

  it("desaturates radar and paints grid overlays with the palette", () => {
    const p = palette();
    expect(
      recolourLayer({ id: "wx-radar-1", type: "raster", source: "wx-radar-1", paint: { "raster-opacity": 0.7 } }, p),
    ).toMatchObject({ paint: { "raster-opacity": 0.7, "raster-saturation": -1 } });
    expect(recolourLayer({ id: "wx-grid-label", type: "symbol", source: "wx-grid" }, p)).toMatchObject({
      paint: { "text-color": p.ink, "text-halo-color": p.halo, "icon-color": p.ink },
    });
    const cloud = recolourLayer({ id: "wx-grid-cloud", type: "circle", source: "wx-grid" }, p);
    expect(collectPaintColours({ version: 8, sources: {}, layers: [cloud] }).filter(isColourLiteral)).toEqual([
      p.cloudLow,
      p.cloudHigh,
      p.inkMuted,
    ]);
  });
});
