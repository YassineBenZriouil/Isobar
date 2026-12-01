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
import { WeatherServiceError, type ForecastBundle } from "@/services/weather/models";
import { getForecast } from "@/services/weather/providerRegistry";
import { setPreference } from "@/stores";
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
  getForecastMock.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("TodayPage", () => {
  it("shows a loading line and holds the layout while the first forecast loads", () => {
    getForecastMock.mockReturnValue(new Promise<ForecastBundle>(() => undefined));
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "London" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading forecast for London…");
  });

  it("explains a failed request by kind and retries", async () => {
    getForecastMock.mockRejectedValue(new WeatherServiceError("not-found", "open-meteo", "404"));
    renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("There's no forecast for this place.");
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
