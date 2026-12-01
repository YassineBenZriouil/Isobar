import { QueryClient } from "@tanstack/react-query";
import { WeatherServiceError } from "@/services/weather/models";

const MINUTE = 60_000;

/** Errors that will not change on a retry. */
export function isPermanentError(error: unknown): boolean {
  return (
    error instanceof WeatherServiceError && (error.kind === "not-found" || error.kind === "invalid-response")
  );
}

/**
 * Timeouts are not retried: each attempt already waited the full 10 s, so retrying would
 * keep the user waiting over half a minute before the error shows.
 */
export function isTimeoutError(error: unknown): boolean {
  return error instanceof WeatherServiceError && error.kind === "timeout";
}

/** Up to two retries for transient failures (network, rate-limit, unavailable, unknown). */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return !isPermanentError(error) && !isTimeoutError(error) && failureCount < 2;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * MINUTE,
        gcTime: 24 * 60 * MINUTE,
        refetchOnWindowFocus: true,
        retry: shouldRetry,
        // Serve cached data while offline; try the network once, then pause until online.
        networkMode: "offlineFirst",
      },
    },
  });
}
