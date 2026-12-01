import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, stubFetch, stubHangingFetch } from "@/services/weather/__fixtures__/mockFetch";
import { weatherKeys } from "@/services/weather/hooks";
import type { AirQualityBundle, GeoLocation } from "@/services/weather/models";
import { DEFAULT_LOCATION } from "@/stores";
import { locationActions } from "@/stores/locations";
import { AirQualityPage, AirQualitySummaryCard } from "./index";

const NEW_YORK: GeoLocation = {
  id: "geonames:5128581",
  name: "New York",
  admin1: "New York",
  country: "United States",
  countryCode: "US",
  latitude: 40.71427,
  longitude: -74.00597,
  timezone: "America/New_York",
  source: "search",
};

function bundle(overrides: Partial<AirQualityBundle> = {}): AirQualityBundle {
  const time = Date.UTC(2026, 11, 1, 12);
  return {
    time,
    timezone: "Europe/London",
    european: { standard: "european", value: 32, category: "Fair", scaleMax: 100 },
    us: { standard: "us", value: 58, category: "Moderate", scaleMax: 500 },
    pollutants: {
      pm2_5: 18.4,
      pm10: 22,
      nitrogen_dioxide: 21,
      ozone: 40,
      sulphur_dioxide: 3.2,
      carbon_monoxide: 210,
    },
    pollen: { alder: 0, birch: 0, grass: 0, mugwort: 0, olive: 0, ragweed: 0 },
    uvIndex: 1,
    hourly: Array.from({ length: 48 }, (_, i) => ({
      time: time + i * 3_600_000,
      europeanAqi: 20 + (i % 10),
      usAqi: 40 + (i % 10),
      pm2_5: 10 + (i % 5),
      pm10: 15,
    })),
    provenance: {
      provider: "open-meteo",
      product: "Open-Meteo Air Quality API",
      fetchedAt: Date.now(),
      attribution: "Weather data by Open-Meteo.com",
      attributionUrl: "https://open-meteo.com/",
    },
    ...overrides,
  };
}

function setup(seed?: { location: GeoLocation; data: AirQualityBundle }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (seed) client.setQueryData(weatherKeys.airQuality(seed.location), seed.data);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return { client, wrapper };
}

beforeEach(() => {
  localStorage.clear();
  locationActions.setActive(DEFAULT_LOCATION);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AirQualitySummaryCard", () => {
  it("shows the loading state", () => {
    stubHangingFetch();
    const { wrapper } = setup();
    render(<AirQualitySummaryCard />, { wrapper });
    expect(screen.getByText("Loading air quality…")).toBeInTheDocument();
  });

  it("shows the European index outside the US, with a link to the Air page", () => {
    stubHangingFetch();
    const { wrapper } = setup({ location: DEFAULT_LOCATION, data: bundle() });
    render(<AirQualitySummaryCard />, { wrapper });
    expect(screen.getByText("32")).toBeInTheDocument();
    expect(screen.getByText("Fair")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "European AQI" })).toHaveAttribute("aria-valuetext", "32 · Fair");
    expect(screen.getByRole("link", { name: /details/i })).toHaveAttribute("href", "/air");
  });

  it("uses the US AQI for a US location", () => {
    stubHangingFetch();
    const { wrapper } = setup({ location: NEW_YORK, data: bundle({ timezone: "America/New_York" }) });
    render(<AirQualitySummaryCard location={NEW_YORK} />, { wrapper });
    expect(screen.getByRole("meter", { name: "US AQI" })).toHaveAttribute("aria-valuetext", "58 · Moderate");
  });

  it("says the index is unavailable instead of inventing a value", () => {
    stubHangingFetch();
    const data = bundle({ european: { standard: "european", value: null, category: null, scaleMax: 100 } });
    const { wrapper } = setup({ location: DEFAULT_LOCATION, data });
    render(<AirQualitySummaryCard />, { wrapper });
    expect(screen.getByText("Air quality isn't available")).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });

  it("shows an error with a retry action", async () => {
    stubFetch(jsonResponse({}, 400));
    const { wrapper } = setup();
    render(<AirQualitySummaryCard />, { wrapper });
    expect(await screen.findByRole("alert")).toHaveTextContent("The weather service sent air quality data in a form the app couldn't read.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("AirQualityPage", () => {
  it("shows the index, pollutants against WHO guidelines, UV and pollen", async () => {
    stubHangingFetch();
    const { wrapper } = setup({ location: DEFAULT_LOCATION, data: bundle() });
    render(<AirQualityPage />, { wrapper });

    expect(screen.getByRole("heading", { level: 1, name: "Air quality" })).toBeInTheDocument();
    expect(screen.getByText(/^England, United Kingdom · .+ local time · Updated .+$/)).toBeInTheDocument();
    expect(screen.queryByText(/Europe\/London/)).not.toBeInTheDocument();
    expect(screen.getByText(/^Reading for /)).toBeInTheDocument();
    expect(screen.getByText(/European Air Quality Index \(EEA\)/)).toBeInTheDocument();
    expect(screen.getByText("Source: Open-Meteo Air Quality API, CAMS model data.")).toBeInTheDocument();

    const table = screen.getByRole("table");
    const pm25 = within(table).getByRole("row", { name: /PM2\.5/ });
    expect(within(pm25).getByText("Above guideline")).toBeInTheDocument();
    expect(within(pm25).getByText("15")).toBeInTheDocument();
    const pm10 = within(table).getByRole("row", { name: /PM10/ });
    expect(within(pm10).getByText("Within guideline")).toBeInTheDocument();
    // Phone layout: the same comparison as stacked rows, nothing off-screen.
    const list = screen.getByRole("list", { name: "Pollutants against WHO guideline levels" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    expect(within(list).getByText("Above guideline")).toBeInTheDocument();
    expect(screen.getByText("1 of 6 pollutants is above the WHO guideline level.")).toBeInTheDocument();

    expect(screen.getByText("No sun protection is needed.")).toBeInTheDocument();
    expect(screen.getAllByText("0 grains/m³ · None")).toHaveLength(6);
    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "US" }));
    expect(screen.getByText(/US AQI \(EPA\)/)).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "US AQI" })).toHaveAttribute("aria-valuetext", "58 · Moderate");
  });

  it("says when pollen is not covered", () => {
    stubHangingFetch();
    const { wrapper } = setup({ location: DEFAULT_LOCATION, data: bundle({ pollen: null }) });
    render(<AirQualityPage />, { wrapper });
    expect(
      screen.getByText(
        "Pollen data is not available for this location. Open-Meteo provides pollen forecasts for Europe only.",
      ),
    ).toBeInTheDocument();
  });

  it("defaults to the US AQI for a US location", () => {
    stubHangingFetch();
    locationActions.setActive(NEW_YORK);
    const { wrapper } = setup({ location: NEW_YORK, data: bundle({ timezone: "America/New_York" }) });
    render(<AirQualityPage />, { wrapper });
    expect(screen.getByRole("radio", { name: "US" })).toHaveAttribute("aria-checked", "true");
  });

  it("shows the loading state", () => {
    stubHangingFetch();
    const { wrapper } = setup();
    render(<AirQualityPage />, { wrapper });
    expect(screen.getByText("Loading air quality…")).toBeInTheDocument();
  });
});
