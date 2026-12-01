import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import type { GeoLocation } from "@/services/weather/models";

export function renderWithProviders(ui: ReactElement, { path = "/places" }: { path?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export function place(id: string, name: string, extra: Partial<GeoLocation> = {}): GeoLocation {
  return {
    id,
    name,
    admin1: null,
    country: null,
    countryCode: null,
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    source: "search",
    ...extra,
  };
}
