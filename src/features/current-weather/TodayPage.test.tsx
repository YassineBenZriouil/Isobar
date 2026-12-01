import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import {
  BASE_TIME,
  current,
  hours,
  makeAirQuality,
  makeForecast,
  provenance,
} from "@/features/forecasts/testing/makeForecast";
import {
  WeatherServiceError,
  type ForecastBundle,
  type GeoLocation,
  type WeatherErrorKind,
} from "@/services/weather/models";
import { getForecast } from "@/services/weather/providerRegistry";
import { DEFAULT_LOCATION, setPreference } from "@/stores";
import { locationActions } from "@/stores/locations";
import { TodayPage } from "./TodayPage";

vi.mock("@/services/weather/providerRegistry", () => ({ getForecast: vi.fn() }));
vi.mock("@/services/weather/providers/openMeteoAirQuality.provider", () => ({
  fetchAirQuality: vi.fn(() => Promise.resolve(makeAirQuality())),
}));
// Owned by the environment feature; stubbed so this test covers only the Today page.
vi.mock("@/features/air-quality", () => ({
  AirQualitySummaryCard: () => <section aria-label="Air quality summary" />,
}));

const getForecastMock = vi.mocked(getForecast);

function renderPage(): void {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  render(<TodayPage />, { wrapper });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(BASE_TIME + 20 * 60_000);
  setPreference("temperatureUnit", "celsius");
  setPreference("windUnit", "kmh");
  setPreference("timeFormat", "24h");
  setPreference("forecastDays", 7);
  locationActions.setActive(DEFAULT_LOCATION);
  getForecastMock.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const DEVICE_LOCATION: GeoLocation = {
  id: "geo:51.51,-0.13",
  name: "Current location",
  admin1: null,
  country: null,
  countryCode: null,
  latitude: 51.5074,
  longitude: -0.1278,
  timezone: "Europe/London",
  source: "device",
};

describe("TodayPage", () => {
  it("shows a loading line and holds the layout while the first forecast loads", () => {
    getForecastMock.mockReturnValue(new Promise<ForecastBundle>(() => undefined));
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "London" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading forecast for London…");
  });

  it.each<[WeatherErrorKind, string]>([
    ["network", "Couldn't reach the weather service to load the forecast."],
    ["timeout", "The weather service took too long to send the forecast."],
    ["rate-limit", "The weather service is limiting requests, so the forecast couldn't load."],
    ["unavailable", "The weather service isn't available right now, so the forecast couldn't load."],
    ["not-found", "The forecast isn't available for this place."],
    ["invalid-response", "The weather service sent the forecast in a form the app couldn't read."],
  ])("explains a %s error", async (kind, title) => {
    getForecastMock.mockRejectedValue(new WeatherServiceError(kind, "open-meteo", kind));
    renderPage();
    expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent(title);
  });

  it("says when the browser is offline and nothing is cached", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    getForecastMock.mockRejectedValue(new WeatherServiceError("network", "open-meteo", "offline"));
    renderPage();
    expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent(
      "You're offline, and there's no saved copy of the forecast.",
    );
  });

  it("explains a failed request by kind and retries", async () => {
    getForecastMock.mockRejectedValue(new WeatherServiceError("not-found", "open-meteo", "404"));
    renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The forecast isn't available for this place.");
    expect(getForecastMock).toHaveBeenCalledTimes(1);

    getForecastMock.mockResolvedValue(makeForecast());
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "Now" })).toBeInTheDocument();
  });

  it("renders current conditions, insights, hourly and daily forecasts", async () => {
    getForecastMock.mockResolvedValue(
      makeForecast({
        current: current({ temperature: 9.4, uvIndex: null }),
        hourly: hours(48, (i) => ({ precipitationProbability: i === 5 ? 70 : 10, precipitation: 0 })),
      }),
    );
    renderPage();

    const now = await screen.findByRole("region", { name: "Now" });
    expect(within(now).getByText("9°C")).toBeInTheDocument();
    expect(within(now).getByText("Overcast")).toBeInTheDocument();

    expect(screen.getByRole("region", { name: "Coming up" })).toHaveTextContent("Rain likely from 15:00");
    expect(screen.getByRole("region", { name: "Hourly" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Hour by hour, next 24 hours" })).toHaveAttribute("tabindex", "0");

    // Missing UV reads as "not available", never 0.
    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByText("not available")).toHaveClass("sr-only");

    const daily = screen.getByRole("region", { name: "Daily" });
    const today = within(daily).getByRole("button", { name: /Today/ });
    expect(today).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(today);
    expect(today).toHaveAttribute("aria-expanded", "true");
    expect(within(daily).getByText("Daylight")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Air quality summary" })).toBeInTheDocument();
  });

  it("shows the place, local time and update time as the meta line", async () => {
    getForecastMock.mockResolvedValue(makeForecast());
    renderPage();
    await screen.findByRole("region", { name: "Now" });
    const meta = screen.getByText(/local time/).closest("p");
    expect(meta).toHaveTextContent(/^England, United Kingdom · 10:20 local time · Updated 10:15$/);
  });

  it("shows coordinates in the meta line for a device location without a region", async () => {
    locationActions.setActive(DEVICE_LOCATION);
    getForecastMock.mockResolvedValue(makeForecast());
    renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "Current location" })).toBeInTheDocument();
    const meta = screen.getByText(/local time/).closest("p");
    expect(meta).toHaveTextContent(/^51\.51° N, 0\.13° W · 10:20 local time/);
  });

  it("shows current conditions in the hourly Now cell and the warmest-now insight", async () => {
    // The 10:00 hour forecasts 13°, but it is 12° now and later hours are cooler.
    getForecastMock.mockResolvedValue(
      makeForecast({
        current: current({ temperature: 12, apparentTemperature: 10, windSpeed: 30 }),
        hourly: hours(48, (i) => ({ temperature: i === 0 ? 13 : 11 - i * 0.1, precipitationProbability: 10 })),
      }),
    );
    renderPage();

    const now = await screen.findByRole("region", { name: "Now" });
    expect(within(now).getByText("12°C")).toBeInTheDocument();

    const list = screen.getByRole("region", { name: /Hour by hour/ });
    const nowCell = within(list).getByText("Now").closest("li");
    if (!nowCell) throw new Error("expected a Now cell");
    expect(nowCell).toHaveTextContent("12°");
    expect(nowCell).not.toHaveTextContent("13°");
    expect(nowCell).toHaveTextContent("30 km/h");
    expect(nowCell).toHaveTextContent("10%");

    const insights = screen.getByRole("region", { name: "Coming up" });
    expect(insights).toHaveTextContent("Warmest now, cooler later today");
    expect(insights).toHaveTextContent("12°C now");
  });

  it("says forecasts are unavailable from the fallback source instead of rendering empty sections", async () => {
    getForecastMock.mockResolvedValue(
      makeForecast({
        hourly: [],
        daily: [],
        isFallback: true,
        provenance: provenance({
          provider: "openweathermap",
          attribution: "Weather data provided by OpenWeather",
          attributionUrl: "https://openweathermap.org/",
        }),
      }),
    );
    renderPage();

    expect(await screen.findByText("Hourly and daily forecasts aren't available right now.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Hourly" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Daily" })).not.toBeInTheDocument();
    expect(screen.getByText(/Backup source/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Weather data provided by OpenWeather" })).toBeInTheDocument();
  });
});
