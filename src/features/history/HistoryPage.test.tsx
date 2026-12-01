import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse } from "@/services/weather/__fixtures__/mockFetch";
import { latestArchiveDate, weatherKeys } from "@/services/weather/hooks";
import type { HistoricalDay, HistoryBundle } from "@/services/weather/models";
import { DEFAULT_LOCATION } from "@/stores";
import { locationActions } from "@/stores/locations";
import { presetRange } from "./historyRange";
import { HistoryPage } from "./index";

/** Archive requests answer with `archive` (or hang); forecast requests always hang. */
function routeFetch(archive: Response | null) {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (archive !== null && url.includes("archive-api")) return Promise.resolve(archive);
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
      });
    }),
  );
}

function day(date: string, values: Partial<HistoricalDay> = {}): HistoricalDay {
  return {
    date,
    time: Date.parse(`${date}T00:00:00Z`),
    temperatureMax: 10,
    temperatureMin: 2,
    temperatureMean: 6,
    precipitationSum: 1,
    windSpeedMax: 12,
    windGustsMax: 25,
    condition: { family: "cloudy", description: "Overcast", code: 3, isDay: true },
    ...values,
  };
}

function historyBundle(startDate: string, endDate: string, days: HistoricalDay[]): HistoryBundle {
  return {
    timezone: "Europe/London",
    startDate,
    endDate,
    days,
    kind: "observed",
    provenance: {
      provider: "open-meteo",
      product: "ERA5 reanalysis",
      fetchedAt: Date.now(),
      attribution: "Weather data by Open-Meteo.com",
      attributionUrl: "https://open-meteo.com/",
    },
  };
}

function setup(seed?: HistoryBundle) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (seed) client.setQueryData(weatherKeys.history(DEFAULT_LOCATION, seed.startDate, seed.endDate), seed);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { wrapper };
}

const latest = latestArchiveDate(DEFAULT_LOCATION.timezone);
const thirty = presetRange("30d", latest);

beforeEach(() => {
  localStorage.clear();
  locationActions.setActive(DEFAULT_LOCATION);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HistoryPage", () => {
  it("explains the archive lag and shows the loading state", () => {
    routeFetch(null);
    const { wrapper } = setup();
    render(<HistoryPage />, { wrapper });
    expect(screen.getByText(/^Observed data ends on .+\. Recent days are added as the archive updates\.$/)).toBeInTheDocument();
    expect(screen.getByText("Loading observed history…")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "30 days" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("combobox", { name: "Date range" })).toHaveValue("30d");
    expect(screen.getByText(/ local time$/)).toBeInTheDocument();
  });

  it("shows summary figures, observed labels and a data table", () => {
    routeFetch(null);
    const days = [
      day(thirty.startDate, { temperatureMax: 14, condition: { family: "rain", description: "Rain", code: 61, isDay: true } }),
      day(latest, { temperatureMin: -3, precipitationSum: 6 }),
    ];
    const { wrapper } = setup(historyBundle(thirty.startDate, thirty.endDate, days));
    render(<HistoryPage />, { wrapper });

    expect(screen.getByRole("region", { name: "Summary" })).toBeInTheDocument();
    expect(screen.getByText("Warmest day")).toBeInTheDocument();
    expect(screen.getAllByText("Observed").length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText("Forecast")).toBeInTheDocument();
    expect(screen.getByText("Loading the comparison…")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Days by condition" })).toHaveTextContent("Rain1 day");
    expect(screen.getByRole("table", { name: "Observed daily values" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Observed daily values, scrollable" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByText(/ local time · Updated /)).toBeInTheDocument();
    expect(screen.getByText("Data table · Observed")).toBeInTheDocument();
  });

  it("shows the empty state for a range with no days", () => {
    routeFetch(null);
    const { wrapper } = setup(historyBundle(thirty.startDate, thirty.endDate, []));
    render(<HistoryPage />, { wrapper });
    expect(screen.getByText("No observed days in this range")).toBeInTheDocument();
  });

  it("shows not-found as a range that is too recent", async () => {
    routeFetch(jsonResponse({ error: true, reason: "Not found" }, 404));
    const { wrapper } = setup();
    render(<HistoryPage />, { wrapper });
    expect(await screen.findByText("No observed data for these dates yet")).toBeInTheDocument();
  });

  it("shows other errors with a retry action", async () => {
    routeFetch(jsonResponse({ error: true, reason: "Bad request" }, 400));
    const { wrapper } = setup();
    render(<HistoryPage />, { wrapper });
    expect(await screen.findByText("The weather service sent observed history in a form the app couldn't read.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("validates a custom range before using it", async () => {
    routeFetch(null);
    const user = userEvent.setup();
    const { wrapper } = setup();
    render(<HistoryPage />, { wrapper });

    await user.click(screen.getByRole("radio", { name: "Custom" }));
    const start = screen.getByLabelText("Start date");
    expect(start).toHaveAttribute("min", "1940-01-01");
    expect(start).toHaveAttribute("max", latest);

    await user.clear(start);
    await user.type(start, "2026-11-20");
    const end = screen.getByLabelText("End date");
    await user.clear(end);
    await user.type(end, "2026-11-10");
    await user.click(screen.getByRole("button", { name: "Show range" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a start date on or before the end date.");
    expect(start).toHaveAttribute("aria-invalid", "true");
  });
});
