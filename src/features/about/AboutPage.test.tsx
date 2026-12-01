import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { APP_VERSION } from "@/components/layout";
import { AboutPage } from "./AboutPage";

function renderPage() {
  return render(
    <MemoryRouter>
      <AboutPage />
    </MemoryRouter>,
  );
}

describe("AboutPage", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the logo, the tagline and what Isobar is", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "About" })).toBeInTheDocument();
    expect(screen.getByText("isobar")).toBeInTheDocument();
    expect(screen.getByText("The weather, read plainly.")).toBeInTheDocument();
  });

  it("links each page it describes", () => {
    renderPage();
    const card = screen.getByRole("region", { name: "What it shows" });
    for (const [name, href] of [
      ["Today", "/"],
      ["Air", "/air"],
      ["Map", "/map"],
      ["History", "/history"],
      ["Places", "/places"],
      ["Settings", "/settings"],
    ] as const) {
      expect(within(card).getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute("href", href);
    }
  });

  it("links every data source with its attribution", () => {
    renderPage();
    expect(screen.getByRole("link", { name: /Open-Meteo/ })).toHaveAttribute("href", "https://open-meteo.com/");
    expect(screen.getByRole("link", { name: /RainViewer/ })).toHaveAttribute("href", "https://www.rainviewer.com/");
    expect(screen.getByRole("link", { name: /OpenFreeMap/ })).toHaveAttribute("href", "https://openfreemap.org/");
    expect(screen.getByRole("link", { name: /OpenStreetMap/ })).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/copyright",
    );
    expect(screen.getByRole("link", { name: /OpenWeatherMap/ })).toHaveAttribute(
      "href",
      "https://openweathermap.org/",
    );
    expect(screen.getByText(/Weather data by Open-Meteo.com/)).toBeInTheDocument();
    expect(screen.getByText(/Weather data by RainViewer/)).toBeInTheDocument();
  });

  it("reports whether the OpenWeatherMap fallback is configured", () => {
    vi.stubEnv("VITE_OPENWEATHERMAP_API_KEY", "");
    const { unmount } = renderPage();
    expect(screen.getByText("Not configured")).toBeInTheDocument();
    unmount();
    vi.stubEnv("VITE_OPENWEATHERMAP_API_KEY", "key");
    renderPage();
    expect(screen.getByText("Configured")).toBeInTheDocument();
  });

  it("states the known limits and the privacy facts", () => {
    renderPage();
    expect(screen.getByText(/Pollen covers Europe only/)).toBeInTheDocument();
    expect(screen.getByText(/There are no weather alerts/)).toBeInTheDocument();
    const privacy = screen.getByRole("region", { name: "Privacy" });
    expect(within(privacy).getByText(/local storage/)).toBeInTheDocument();
    expect(within(privacy).getByText(/rounded to 2 decimal places/)).toBeInTheDocument();
  });

  it("shows the version and the design system", () => {
    renderPage();
    const build = screen.getByRole("region", { name: "Build" });
    expect(within(build).getByText(APP_VERSION)).toBeInTheDocument();
    expect(within(build).getByText("YBZ Design System")).toBeInTheDocument();
  });
});
