import { WeatherServiceError } from "@/services/weather/models";
import { createQueryClient, shouldRetry } from "./queryClient";

describe("query client", () => {
  it("does not retry permanent errors", () => {
    expect(shouldRetry(0, new WeatherServiceError("not-found", "open-meteo", "x"))).toBe(false);
    expect(shouldRetry(0, new WeatherServiceError("invalid-response", "open-meteo", "x"))).toBe(false);
  });

  it("does not retry timeouts, so they surface after one wait", () => {
    expect(shouldRetry(0, new WeatherServiceError("timeout", "open-meteo", "x"))).toBe(false);
  });

  it("retries transient errors up to twice", () => {
    for (const kind of ["network", "rate-limit", "unavailable"] as const) {
      const transient = new WeatherServiceError(kind, "open-meteo", "x");
      expect(shouldRetry(1, transient)).toBe(true);
      expect(shouldRetry(2, transient)).toBe(false);
    }
    expect(shouldRetry(0, new Error("boom"))).toBe(true);
  });

  it("serves cached data offline", () => {
    const defaults = createQueryClient().getDefaultOptions().queries;
    expect(defaults?.networkMode).toBe("offlineFirst");
    expect(defaults?.staleTime).toBe(5 * 60_000);
  });
});
