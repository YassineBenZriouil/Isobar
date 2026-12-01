import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setTheme } from "@/stores";
import { locationsStore } from "@/stores/locations";
import { themeStore } from "@/stores/theme";
import { renderWithProviders } from "@/features/locations/testUtils";
import { BASE_STYLE_URL, PALETTE_TOKENS } from "./mapStyle";
import { WeatherMapPage } from "./WeatherMapPage";

const fake = vi.hoisted(() => {
  type Handler = (event: unknown) => void;
  interface Layer {
    id: string;
    type: string;
    source?: string;
    paint?: Record<string, unknown>;
    layout?: Record<string, unknown>;
  }
  class FakeMap {
    static instances: FakeMap[] = [];
    options: Record<string, unknown>;
    handlers = new Map<string, Handler[]>();
    layers: Layer[] = [];
    sources = new Map<string, Record<string, unknown>>();
    touchZoomRotate = { disableRotation: () => undefined };
    addImage = vi.fn();
    setLayoutProperty = vi.fn();
    setPaintProperty = vi.fn();
    setStyle = vi.fn();
    flyTo = vi.fn();
    jumpTo = vi.fn();
    remove = vi.fn();
    gridData = vi.fn();
    constructor(options: Record<string, unknown>) {
      this.options = options;
      FakeMap.instances.push(this);
    }
    on(type: string, handler: Handler) {
      this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler]);
      return this;
    }
    fire(type: string, event: unknown = {}) {
      for (const handler of this.handlers.get(type) ?? []) handler(event);
    }
    addControl() {
      return this;
    }
    addSource(id: string, source: Record<string, unknown>) {
      this.sources.set(id, { ...source, setData: this.gridData });
    }
    getSource(id: string) {
      return this.sources.get(id);
    }
    removeSource(id: string) {
      this.sources.delete(id);
    }
    addLayer(layer: Layer) {
      this.layers.push(layer);
    }
    getLayer(id: string) {
      return this.layers.find((layer) => layer.id === id);
    }
    removeLayer(id: string) {
      this.layers = this.layers.filter((layer) => layer.id !== id);
    }
    getStyle() {
      return { version: 8, sources: {}, layers: this.layers };
    }
    getBounds() {
      return { getNorth: () => 53, getSouth: () => 50, getEast: () => 2, getWest: () => -3 };
    }
    getCenter() {
      return { lat: 51.5, lng: -0.12 };
    }
    getZoom() {
      return 6;
    }
  }
  class FakeMarker {
    element: HTMLElement = document.createElement("div");
    constructor(options: { element?: HTMLElement } = {}) {
      if (options.element) this.element = options.element;
    }
    setLngLat() {
      return this;
    }
    addTo() {
      return this;
    }
    remove() {
      return this;
    }
    getElement() {
      return this.element;
    }
  }
  return { FakeMap, FakeMarker, webgl: { value: true } };
});

vi.mock("maplibre-gl", () => ({
  MapLibreMap: fake.FakeMap,
  Marker: fake.FakeMarker,
  setWorkerUrl: () => undefined,
  NavigationControl: function NavigationControl() {
    return {};
  },
  GeoJSONSource: function GeoJSONSource() {
    return {};
  },
}));

vi.mock("./radar", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  supportsWebGL: () => fake.webgl.value,
}));

const provenance = {
  provider: "rainviewer",
  product: "Radar",
  fetchedAt: 0,
  attribution: "Weather data by RainViewer",
  attributionUrl: "https://www.rainviewer.com/",
};
const gridCalls: [unknown, boolean][] = [];

vi.mock("@/services/weather/hooks", () => ({
  useRadarFrames: () => ({
    data: {
      frames: [
        { time: 1_000, tileUrl: "https://tiles.example/a/{z}/{x}/{y}.png" },
        { time: 2_000, tileUrl: "https://tiles.example/b/{z}/{x}/{y}.png" },
      ],
      maxZoom: 7,
      tileSize: 256,
      provenance,
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useMapGrid: (bounds: unknown, enabled: boolean) => {
    gridCalls.push([bounds, enabled]);
    return {
      data: enabled
        ? {
            time: 0,
            samples: [
              {
                latitude: 51.5,
                longitude: -0.12,
                temperature: 9,
                windSpeed: 12,
                windDirection: 200,
                cloudCover: 75,
                precipitation: 0,
              },
            ],
            provenance: { ...provenance, provider: "open-meteo", attribution: "Weather data by Open-Meteo.com" },
          }
        : undefined,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    };
  },
}));

function currentMap() {
  const map = fake.FakeMap.instances.at(-1);
  if (!map) throw new Error("map not created");
  return map;
}

function loadMap() {
  const map = currentMap();
  act(() => {
    map.fire("style.load");
    map.fire("load");
  });
  return map;
}

describe("WeatherMapPage", () => {
  beforeEach(() => {
    localStorage.clear();
    locationsStore.reload();
    themeStore.reload();
    fake.FakeMap.instances = [];
    fake.webgl.value = true;
    gridCalls.length = 0;
    for (const token of Object.values(PALETTE_TOKENS)) {
      document.documentElement.style.setProperty(token, "rgb(100, 100, 100)");
    }
  });

  it("creates a recoloured OpenFreeMap map and shows the latest radar frame in grey", () => {
    renderWithProviders(<WeatherMapPage />, { path: "/map" });
    const map = currentMap();
    expect(map.options.style).toBe(BASE_STYLE_URL);
    expect(typeof map.options.transformStyle).toBe("function");
    expect(map.options.center).toEqual([-0.12574, 51.50853]);

    loadMap();
    expect(map.addImage).toHaveBeenCalledWith("wx-arrow", expect.anything(), { sdf: true });
    expect(map.sources.get("wx-radar-2000")).toMatchObject({ type: "raster", maxzoom: 7, tileSize: 256 });
    expect(map.getLayer("wx-radar-2000")).toMatchObject({ paint: { "raster-saturation": -1 } });
    expect(map.setPaintProperty).toHaveBeenCalledWith("wx-radar-2000", "raster-opacity", 0.7);
    expect(screen.getByText(/Radar, past 2 hours/)).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Radar time" })).toHaveValue("1");
  });

  it("switches to a grid layer, fetches it, and lists the values in view", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WeatherMapPage />, { path: "/map" });
    const map = loadMap();
    expect(gridCalls.at(-1)?.[1]).toBe(false);

    await user.click(screen.getByRole("radio", { name: "Temperature" }));
    expect(gridCalls.at(-1)).toEqual([{ north: 53, south: 50, east: 2, west: -3 }, true]);
    expect(map.setLayoutProperty).toHaveBeenCalledWith("wx-grid-label", "visibility", "visible");
    expect(map.setLayoutProperty).toHaveBeenCalledWith("wx-grid-label", "text-field", ["get", "temperatureLabel"]);
    expect(map.setLayoutProperty).toHaveBeenCalledWith("wx-radar-2000", "visibility", "none");
    expect(map.gridData).toHaveBeenCalled();
    expect(screen.getByText(/sampled at up to 40 points/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show values as a list" }));
    const table = screen.getByRole("table");
    expect(within(table).getByText("51.50° N, 0.12° W")).toBeInTheDocument();
    expect(within(table).getByText(/^(9°C|48°F)$/)).toBeInTheDocument();
  });

  it("offers the weather for a clicked point", async () => {
    const user = userEvent.setup();
    renderWithProviders(<WeatherMapPage />, { path: "/map" });
    const map = loadMap();
    act(() => {
      map.fire("click", { lngLat: { lat: 48.8566, lng: 2.3522 } });
    });
    await user.click(screen.getByRole("button", { name: "Show weather here" }));
    expect(locationsStore.getSnapshot().active).toMatchObject({
      id: "geo:48.86,2.35",
      name: "Selected point",
      latitude: 48.86,
      longitude: 2.35,
    });
    expect(map.flyTo).toHaveBeenCalled();
  });

  it("repaints from the tokens when the theme changes", async () => {
    renderWithProviders(<WeatherMapPage />, { path: "/map" });
    const map = loadMap();
    act(() => {
      setTheme("light");
    });
    await vi.waitFor(() => {
      expect(map.setStyle).toHaveBeenCalledWith(expect.objectContaining({ version: 8 }), { diff: true });
    });
  });

  it("says when the base map fails to load", () => {
    renderWithProviders(<WeatherMapPage />, { path: "/map" });
    const map = currentMap();
    act(() => {
      map.fire("error", { error: new Error("style") });
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the base map.");
  });

  it("explains when WebGL is unavailable", () => {
    fake.webgl.value = false;
    renderWithProviders(<WeatherMapPage />, { path: "/map" });
    expect(screen.getByRole("alert")).toHaveTextContent("The map can't be shown in this browser.");
    expect(fake.FakeMap.instances).toHaveLength(0);
  });
});
