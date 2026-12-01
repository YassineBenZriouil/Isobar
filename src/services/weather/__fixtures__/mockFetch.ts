import { vi } from "vitest";

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Replace global fetch with a queue of canned answers (a Response, or an Error to reject with).
 * Returns the requested URLs for assertions.
 */
export function stubFetch(...answers: Array<Response | Error>): string[] {
  const urls: string[] = [];
  const queue = [...answers];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string | URL | Request): Promise<Response> => {
      urls.push(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      const next = queue.shift();
      if (next === undefined) return Promise.reject(new Error("Unexpected fetch"));
      if (next instanceof Error) return Promise.reject(next);
      return Promise.resolve(next);
    }),
  );
  return urls;
}

/** fetch that never answers until its signal aborts, like a hung server. */
export function stubHangingFetch(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_input: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const reason: unknown = init.signal?.reason;
            reject(reason instanceof Error ? reason : new Error("aborted"));
          });
        }),
    ),
  );
}
