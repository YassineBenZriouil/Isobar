import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { locationsStore } from "@/stores/locations";
import { PlacesPage } from "./PlacesPage";
import { place, renderWithProviders } from "./testUtils";

vi.mock("@/services/weather/providerRegistry", () => ({
  getForecast: () => new Promise(() => undefined),
}));

const rome = place("geonames:3", "Rome", { country: "Italy" });
const oslo = place("geonames:4", "Oslo", { country: "Norway" });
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
});
