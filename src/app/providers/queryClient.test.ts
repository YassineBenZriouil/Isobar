import { WeatherServiceError } from "@/services/weather/models";
import { createQueryClient, shouldRetry } from "./queryClient";

describe("query client", () => {
  it("does not retry permanent errors", () => {
    expect(shouldRetry(0, new WeatherServiceError("not-found", "open-meteo", "x"))).toBe(false);
    expect(shouldRetry(0, new WeatherServiceError("invalid-response", "open-meteo", "x"))).toBe(false);
  });

  it("retries other errors up to twice", () => {
    const error = new WeatherServiceError("network", "open-meteo", "x");
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
    expect(shouldRetry(0, new Error("boom"))).toBe(true);
  });

  it("serves cached data offline", () => {
    const defaults = createQueryClient().getDefaultOptions().queries;
    expect(defaults?.networkMode).toBe("offlineFirst");
    expect(defaults?.staleTime).toBe(5 * 60_000);
  });
});
