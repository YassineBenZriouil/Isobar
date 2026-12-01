import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { GeoLocation } from "@/services/weather/models";
import { locationsStore, LOCATIONS_STORAGE_KEY } from "@/stores/locations";
import { preferencesStore, PREFERENCES_STORAGE_KEY } from "@/stores/preferences";
import { themeStore } from "@/stores/theme";
import { SettingsPage } from "./SettingsPage";

function place(id: string): GeoLocation {
  return {
    id,
    name: `Place ${id}`,
    admin1: null,
    country: null,
    countryCode: null,
    latitude: 1,
    longitude: 2,
    timezone: "UTC",
    source: "search",
  };
}

function renderPage() {
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
}

function storedPreferences(): unknown {
  const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
  return raw === null ? null : JSON.parse(raw);
}

// jsdom has no modal dialog support; give <dialog> the two methods the Dialog uses.
beforeAll(() => {
  const proto = HTMLDialogElement.prototype;
  if (typeof proto.showModal !== "function") {
    proto.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  }
  if (typeof proto.close !== "function") {
    proto.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
  }
});

describe("SettingsPage", () => {
  beforeEach(() => {
    localStorage.clear();
    themeStore.reload();
    preferencesStore.reload();
    locationsStore.reload();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("says changes save automatically", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(screen.getByText("Saved automatically")).toBeInTheDocument();
  });

  it("persists the theme immediately", async () => {
    const user = userEvent.setup();
    renderPage();
    const group = screen.getByRole("radiogroup", { name: "Theme" });
    await user.click(within(group).getByRole("radio", { name: "Auto" }));
    expect(localStorage.getItem("theme")).toBe("auto");
    expect(within(group).getByRole("radio", { name: "Auto" })).toHaveAttribute("aria-checked", "true");
  });

  it("persists unit, time format and forecast length changes", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(screen.getByRole("radiogroup", { name: "Wind" })).getByRole("radio", { name: "kn" }));
    await user.click(
      within(screen.getByRole("radiogroup", { name: "Temperature" })).getByRole("radio", { name: "°F" }),
    );
    await user.click(within(screen.getByRole("radiogroup", { name: "Pressure" })).getByRole("radio", { name: "inHg" }));
    await user.click(
      within(screen.getByRole("radiogroup", { name: "Time format" })).getByRole("radio", { name: "24-hour" }),
    );
    await user.click(
      within(screen.getByRole("radiogroup", { name: "Forecast length" })).getByRole("radio", { name: "14 days" }),
    );
    expect(storedPreferences()).toMatchObject({
      windUnit: "kn",
      temperatureUnit: "fahrenheit",
      pressureUnit: "inhg",
      timeFormat: "24h",
      forecastDays: 14,
    });
  });

  it("clears saved places only after confirmation, and Cancel keeps them", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      LOCATIONS_STORAGE_KEY,
      JSON.stringify({
        active: place("a"),
        saved: [
          { ...place("a"), favorite: true, savedAt: 1 },
          { ...place("b"), favorite: false, savedAt: 2 },
        ],
        recents: [],
      }),
    );
    locationsStore.reload();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Clear saved places" }));
    let dialog = screen.getByRole("alertdialog", { name: "Clear saved places" });
    expect(within(dialog).getByText(/Remove 2 saved places/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(locationsStore.getSnapshot().saved).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Clear saved places" }));
    dialog = screen.getByRole("alertdialog", { name: "Clear saved places" });
    await user.click(within(dialog).getByRole("button", { name: "Clear saved places" }));
    expect(locationsStore.getSnapshot().saved).toEqual([]);
    expect(screen.getByRole("button", { name: "Clear saved places" })).toBeDisabled();
  });

  it("clears recent places straight away", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      LOCATIONS_STORAGE_KEY,
      JSON.stringify({ active: place("a"), saved: [], recents: [place("a"), place("b")] }),
    );
    locationsStore.reload();
    renderPage();
    expect(screen.getByText("2 recent places.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear recent places" }));
    expect(locationsStore.getSnapshot().recents).toEqual([]);
  });

  it("resets settings to the defaults after confirmation", async () => {
    const user = userEvent.setup();
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({ forecastDays: 14, timeFormat: "12h" }));
    localStorage.setItem("theme", "light");
    preferencesStore.reload();
    themeStore.reload();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Reset settings" }));
    const dialog = screen.getByRole("alertdialog", { name: "Reset settings" });
    await user.click(within(dialog).getByRole("button", { name: "Reset settings" }));
    expect(storedPreferences()).toMatchObject({ forecastDays: 7, timeFormat: "auto" });
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("reports whether the OpenWeatherMap fallback is configured", () => {
    vi.stubEnv("VITE_OPENWEATHERMAP_API_KEY", "");
    const { unmount } = render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );
    expect(screen.getByText("Not configured")).toBeInTheDocument();
    unmount();
    vi.stubEnv("VITE_OPENWEATHERMAP_API_KEY", "key");
    renderPage();
    expect(screen.getByText("Configured")).toBeInTheDocument();
  });

  it("links every data source", () => {
    renderPage();
    expect(screen.getByRole("link", { name: /Open-Meteo/ })).toHaveAttribute("href", "https://open-meteo.com/");
    expect(screen.getByRole("link", { name: /RainViewer/ })).toHaveAttribute("href", "https://www.rainviewer.com/");
    expect(screen.getByRole("link", { name: /OpenFreeMap/ })).toHaveAttribute("href", "https://openfreemap.org/");
    expect(screen.getByRole("link", { name: /OpenStreetMap/ })).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/copyright",
    );
  });
});
