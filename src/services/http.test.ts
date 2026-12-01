// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { fetchJson, kindForStatus } from "./http";
import { jsonResponse, stubFetch, stubHangingFetch } from "./weather/__fixtures__/mockFetch";
import { WeatherServiceError } from "./weather/models";

const schema = z.object({ value: z.number() });

async function failure(promise: Promise<unknown>): Promise<WeatherServiceError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof WeatherServiceError) return error;
    throw error;
  }
  throw new Error("expected a rejection");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchJson", () => {
  it("parses a valid body", async () => {
    stubFetch(jsonResponse({ value: 3 }));
    await expect(fetchJson("https://example.test", schema, "open-meteo")).resolves.toEqual({ value: 3 });
  });

  it("maps a network failure to 'network'", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    const error = await failure(fetchJson("https://example.test", schema, "open-meteo"));
    expect(error.kind).toBe("network");
    expect(error.provider).toBe("open-meteo");
  });

  it("maps a hung request to 'timeout'", async () => {
    stubHangingFetch();
    const error = await failure(fetchJson("https://example.test", schema, "rainviewer", { timeoutMs: 10 }));
    expect(error.kind).toBe("timeout");
  });

  it("rethrows the caller's abort untouched (TanStack cancellation)", async () => {
    stubHangingFetch();
    const controller = new AbortController();
    const promise = fetchJson("https://example.test", schema, "open-meteo", { signal: controller.signal });
    controller.abort();
    await expect(promise).rejects.not.toBeInstanceOf(WeatherServiceError);
  });

  it("maps HTTP 429 to 'rate-limit' and keeps the provider's reason", async () => {
    stubFetch(jsonResponse({ error: true, reason: "Too many requests" }, 429));
    const error = await failure(fetchJson("https://example.test", schema, "open-meteo"));
    expect(error.kind).toBe("rate-limit");
    expect(error.message).toContain("Too many requests");
  });

  it("maps a 5xx to 'unavailable'", async () => {
    stubFetch(new Response("Bad gateway", { status: 502 }));
    expect((await failure(fetchJson("https://example.test", schema, "open-meteo"))).kind).toBe("unavailable");
  });

  it("maps a body that is not JSON to 'invalid-response'", async () => {
    stubFetch(new Response("<html>", { status: 200 }));
    expect((await failure(fetchJson("https://example.test", schema, "open-meteo"))).kind).toBe("invalid-response");
  });

  it("maps a schema mismatch to 'invalid-response'", async () => {
    stubFetch(jsonResponse({ value: "three" }));
    expect((await failure(fetchJson("https://example.test", schema, "open-meteo"))).kind).toBe("invalid-response");
  });

  it("maps statuses to kinds", () => {
    expect(kindForStatus(404)).toBe("not-found");
    expect(kindForStatus(400)).toBe("invalid-response");
    expect(kindForStatus(401)).toBe("unavailable");
    expect(kindForStatus(503)).toBe("unavailable");
  });
});
