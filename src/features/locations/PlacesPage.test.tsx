import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { WeatherServiceError, type GeoLocation } from "@/services/weather/models";
import { locationsStore } from "@/stores/locations";
import { PlacesPage } from "./PlacesPage";
import { place, renderWithProviders } from "./testUtils";

const { getForecast } = vi.hoisted(() => ({
  getForecast: vi.fn<(request: { location: GeoLocation }) => Promise<never>>(),
}));

vi.mock("@/services/weather/providerRegistry", () => ({
  getForecast: (request: { location: GeoLocation }) => getForecast(request),
}));

const rome = place("geonames:3", "Rome", { country: "Italy" });
const oslo = place("geonames:4", "Oslo", { country: "Norway", latitude: 59.91, longitude: 10.75 });
const lima = place("geonames:5", "Lima");
const cairo = place("geonames:6", "Cairo");
const quito = place("geonames:7", "Quito");

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<p>Today page</p>} />
      <Route path="*" element={<PlacesPage />} />
    </Routes>,
  );
}

describe("PlacesPage", () => {
  beforeEach(() => {
    localStorage.clear();
    locationsStore.reload();
    getForecast.mockReset();
    getForecast.mockImplementation(() => new Promise<never>(() => undefined));
  });

  it("shows empty states and saves the current place", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText("No saved places yet")).toBeInTheDocument();
    expect(screen.getByText("No recent places")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save place" }));
    expect(locationsStore.getSnapshot().saved.map((item) => item.id)).toEqual(["geonames:2643743"]);
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("lists favourites first and removes with undo", async () => {
    act(() => {
      locationsStore.update((state) => ({
        ...state,
        saved: [
          { ...rome, favorite: false, savedAt: 1 },
          { ...oslo, favorite: true, savedAt: 2 },
        ],
      }));
    });
    const user = userEvent.setup();
    renderPage();
    const saved = screen.getByRole("region", { name: "Saved places" });
    const names = within(saved)
      .getAllByRole("button", { name: /^Show weather for/ })
      .map((button) => button.getAttribute("aria-label"));
    expect(names).toEqual(["Show weather for Oslo, Norway", "Show weather for Rome, Italy"]);
    expect(within(saved).getByRole("button", { name: "Favourite Oslo" })).toHaveAttribute("aria-pressed", "true");

    await user.click(within(saved).getByRole("button", { name: "Remove Rome" }));
    expect(locationsStore.getSnapshot().saved.map((item) => item.id)).toEqual(["geonames:4"]);
    expect(within(saved).getByText(/Removed Rome/)).toBeInTheDocument();

    await user.click(within(saved).getByRole("button", { name: "Undo" }));
    expect(locationsStore.getSnapshot().saved.map((item) => item.id)).toEqual(["geonames:3", "geonames:4"]);
  });

  it("makes a place active and goes to Today", async () => {
    act(() => {
      locationsStore.update((state) => ({ ...state, recents: [rome] }));
    });
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Show weather for Rome, Italy" }));
    expect(locationsStore.getSnapshot().active.id).toBe("geonames:3");
    expect(screen.getByText("Today page")).toBeInTheDocument();
  });

  it("clears recents with undo", async () => {
    act(() => {
      locationsStore.update((state) => ({ ...state, recents: [rome, oslo] }));
    });
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Clear recents" }));
    expect(locationsStore.getSnapshot().recents).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(locationsStore.getSnapshot().recents.map((item) => item.id)).toEqual(["geonames:3", "geonames:4"]);
  });

  it("compares at most four places", async () => {
    act(() => {
      locationsStore.update((state) => ({ ...state, recents: [rome, oslo, lima, cairo, quito] }));
    });
    const user = userEvent.setup();
    renderPage();
    const compare = screen.getByRole("region", { name: "Compare" });
    const toggle = (name: string) => within(compare).getByRole("button", { name });
    // The first two are preselected.
    expect(toggle("Rome")).toHaveAttribute("aria-pressed", "true");
    expect(toggle("Oslo")).toHaveAttribute("aria-pressed", "true");
    await user.click(toggle("Lima"));
    await user.click(toggle("Cairo"));
    expect(within(compare).getByText(/4 selected/)).toBeInTheDocument();
    expect(toggle("Quito")).toHaveAttribute("aria-disabled", "true");
    await user.click(toggle("Quito"));
    expect(toggle("Quito")).toHaveAttribute("aria-pressed", "false");
    expect(within(compare).getByText("You can compare up to 4 places. Deselect one first.")).toBeInTheDocument();
    expect(within(compare).getAllByText("Loading…").length).toBeGreaterThan(0);
  });

  it("shows one error per failed place in the comparison, announced once", async () => {
    getForecast.mockImplementation(({ location }) =>
      location.latitude === rome.latitude
        ? Promise.reject(new WeatherServiceError("invalid-response", "open-meteo", "bad"))
        : new Promise<never>(() => undefined),
    );
    act(() => {
      locationsStore.update((state) => ({ ...state, recents: [rome, oslo] }));
    });
    renderPage();
    const compare = screen.getByRole("region", { name: "Compare" });
    // One retry per view (table on desktop, stack on phones; CSS picks one), not one per cell.
    await waitFor(() => {
      expect(within(compare).getAllByRole("button", { name: "Try again for Rome, Italy" })).toHaveLength(2);
    });
    expect(within(compare).queryByRole("button", { name: /Try again for Oslo/ })).not.toBeInTheDocument();
    const status = within(compare).getByRole("status");
    expect(status).toHaveTextContent(/^Rome: /);
    // Rome's cells show "not available" instead of repeating the error.
    const table = within(compare).getByRole("table");
    expect(within(table).getAllByText("not available").length).toBeGreaterThanOrEqual(7);
  });

  it("points to the header search instead of repeating it", () => {
    renderPage();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a place" })).toBeInTheDocument();
  });

  it("shows coordinates for a place with no region or country", () => {
    const here = place("geo:51.51,-0.13", "Current location", { latitude: 51.51, longitude: -0.13, source: "device" });
    act(() => {
      locationsStore.update((state) => ({ ...state, recents: [here] }));
    });
    renderPage();
    const recent = screen.getByRole("region", { name: "Recent" });
    expect(within(recent).getByText("51.51° N, 0.13° W")).toBeInTheDocument();
  });
});
