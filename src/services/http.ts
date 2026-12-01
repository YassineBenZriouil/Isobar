import { z } from "zod";
import { WeatherServiceError, type ProviderId } from "@/services/weather/models";

/** Per-request timeout. Open-Meteo usually answers in well under a second. */
export const DEFAULT_TIMEOUT_MS = 10_000;

export interface FetchJsonOptions {
  /** TanStack Query's cancellation signal. Aborting it rethrows the abort, not a WeatherServiceError. */
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * GET a JSON document and parse it with `schema`. Every failure becomes a
 * `WeatherServiceError` with a kind the UI can act on:
 *
 *   network failure → "network"        timeout → "timeout"
 *   HTTP 429 → "rate-limit"            HTTP 404 → "not-found"
 *   HTTP 400 / bad JSON / schema mismatch → "invalid-response"
 *   HTTP 5xx and any other status (401/403 for a bad key) → "unavailable"
 *
 * Cancellation by the caller's signal is rethrown untouched so TanStack Query treats it as a cancel.
 */
export async function fetchJson<T>(
  url: string,
  schema: z.ZodType<T>,
  provider: ProviderId,
  options: FetchJsonOptions = {},
): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (timeoutSignal.aborted) {
      throw new WeatherServiceError("timeout", provider, `${provider} did not answer in time`, { cause: error });
    }
    throw new WeatherServiceError("network", provider, `Could not reach ${provider}`, { cause: error });
  }

  if (!response.ok) {
    const reason = await readErrorReason(response);
    throw new WeatherServiceError(kindForStatus(response.status), provider, `${provider} returned HTTP ${response.status}${reason ? `: ${reason}` : ""}`);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (timeoutSignal.aborted) {
      throw new WeatherServiceError("timeout", provider, `${provider} did not answer in time`, { cause: error });
    }
    throw new WeatherServiceError("invalid-response", provider, `${provider} returned a body that is not JSON`, { cause: error });
  }

  return parseResponse(body, schema, provider);
}

/** Zod-parse a provider body, mapping failure to an "invalid-response" WeatherServiceError. */
export function parseResponse<T>(body: unknown, schema: z.ZodType<T>, provider: ProviderId): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new WeatherServiceError(
      "invalid-response",
      provider,
      `${provider} response did not match the expected shape: ${z.prettifyError(result.error)}`,
      { cause: result.error },
    );
  }
  return result.data;
}

export function kindForStatus(status: number): WeatherServiceError["kind"] {
  if (status === 429) return "rate-limit";
  if (status === 404) return "not-found";
  if (status === 400) return "invalid-response";
  return "unavailable";
}

/** Open-Meteo answers errors with `{ error: true, reason }`, OpenWeatherMap with `{ cod, message }`. */
const errorBodySchema = z.object({ reason: z.string().optional(), message: z.string().optional() });

async function readErrorReason(response: Response): Promise<string | null> {
  try {
    const parsed = errorBodySchema.safeParse(await response.json());
    if (!parsed.success) return null;
    return parsed.data.reason ?? parsed.data.message ?? null;
  } catch {
    return null;
  }
}

/** Build a query string; numbers are written as-is, arrays comma-joined (Open-Meteo convention). */
export function buildUrl(base: string, params: Record<string, string | number | ReadonlyArray<string | number>>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    search.set(key, typeof value === "object" ? value.join(",") : String(value));
  }
  return `${base}?${search.toString()}`;
}
