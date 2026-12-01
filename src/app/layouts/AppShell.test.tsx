import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { createAppRoutes } from "@/app/router/router";
import { APP_ROUTES } from "@/app/router/routes";
import { themeStore } from "@/stores/theme";

vi.mock("@/features/locations", () => ({
  LocationSearch: () => <input aria-label="Search places" />,
  UseMyLocationButton: () => <button type="button">Use my location</button>,
  PlacesPage: () => <h1>Places</h1>,
}));
vi.mock("@/features/current-weather", () => ({ TodayPage: () => <h1>Today page</h1> }));
vi.mock("@/features/air-quality", () => ({ AirQualityPage: () => <h1>Air quality</h1> }));
vi.mock("@/features/history", () => ({ HistoryPage: () => <h1>History</h1> }));
vi.mock("@/features/weather-map", () => ({ WeatherMapPage: () => <h1>Map page</h1> }));
vi.mock("@/features/settings", () => ({ SettingsPage: () => <h1>Settings page</h1> }));

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

function navs() {
  const [sidebar, tabBar] = screen.getAllByRole("navigation", { name: "Primary" });
  if (!sidebar || !tabBar) throw new Error("Expected the sidebar and the tab bar");
  return { sidebar, tabBar };
}

describe("AppShell", () => {
  beforeEach(() => {
    localStorage.clear();
    themeStore.reload();
  });

  it("renders the sidebar (every entry) and the tab bar (first five) from the registry", async () => {
    renderAt("/");
    await screen.findByRole("heading", { name: "Today page" });
    const { sidebar, tabBar } = navs();
    expect(
      within(sidebar)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(APP_ROUTES.map((route) => route.label));
    expect(
      within(tabBar)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(APP_ROUTES.slice(0, 5).map((route) => route.label));
    expect(within(tabBar).queryByRole("link", { name: "Settings" })).toBeNull();
  });

  it("marks the current page and sets the document title", async () => {
    renderAt("/history");
    await screen.findByRole("heading", { name: "History" });
    const { sidebar, tabBar } = navs();
    expect(within(sidebar).getByRole("link", { name: "History" })).toHaveAttribute("aria-current", "page");
    expect(within(sidebar).getByRole("link", { name: "Today" })).not.toHaveAttribute("aria-current");
    expect(within(tabBar).getByRole("link", { name: "History" })).toHaveAttribute("aria-current", "page");
    expect(document.title).toBe("History · Isobar");
  });

  it("navigates from the sidebar and updates the title", async () => {
    const user = userEvent.setup();
    const router = renderAt("/");
    await screen.findByRole("heading", { name: "Today page" });
    await user.click(within(navs().sidebar).getByRole("link", { name: "Air" }));
    expect(await screen.findByRole("heading", { name: "Air quality" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/air");
    expect(document.title).toBe("Air quality · Isobar");
  });

  it("lazy-loads the map page", async () => {
    renderAt("/map");
    expect(await screen.findByRole("heading", { name: "Map page" })).toBeInTheDocument();
  });

  it("has landmarks, a skip link, the top bar actions and a settings link for phones", async () => {
    renderAt("/");
    await screen.findByRole("heading", { name: "Today page" });
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("textbox", { name: "Search places" })).toBeInTheDocument();
    expect(within(banner).getByRole("button", { name: "Use my location" })).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });

  it("names the mode the theme toggle switches to", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await screen.findByRole("heading", { name: "Today page" });
    await user.click(screen.getByRole("button", { name: "Light mode" }));
    expect(localStorage.getItem("theme")).toBe("light");
    await user.click(screen.getByRole("button", { name: "Dark mode" }));
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("shows a not-found page linking to Today for unknown paths", async () => {
    const user = userEvent.setup();
    renderAt("/does-not-exist");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(document.title).toBe("Page not found · Isobar");
    await user.click(screen.getByRole("link", { name: "Go to Today" }));
    expect(await screen.findByRole("heading", { name: "Today page" })).toBeInTheDocument();
  });
});
