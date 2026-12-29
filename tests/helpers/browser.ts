import { vi } from "vitest";
import type { ApiResult } from "@/components/api-client";

/** What `apiFetch` returns, for components that take a `send` function. */
export const saved: ApiResult<unknown> = { ok: true, data: {} };

export const conflicted = (value: unknown, version: number): ApiResult<unknown> => ({
  ok: false,
  status: 409,
  code: "conflict",
  message: "Someone else changed this first.",
  current: { value, version },
});

export const failed = (status: number, code: string, message: string): ApiResult<unknown> => ({
  ok: false,
  status,
  code,
  message,
});

export const offline = failed(0, "network", "Could not reach the server.");

/** A `fetch` response without a real body stream, so it also works with fake timers. */
export const reply = (status: number, body: unknown) =>
  ({ ok: status < 300, status, json: async () => body }) as Response;

/**
 * jsdom cannot navigate, so this replaces `window.location` and returns its `assign` spy.
 * Undo with `vi.unstubAllGlobals()`.
 */
export function stubLocation(path: string) {
  const { pathname, search } = new URL(path, "http://localhost");
  const location = { pathname, search, assign: vi.fn() };
  const real = window;
  vi.stubGlobal(
    "window",
    new Proxy(real, {
      get(target, key) {
        if (key === "location") return location;
        const value = Reflect.get(target, key);
        return typeof value === "function" && !("prototype" in value) ? value.bind(target) : value;
      },
    }),
  );
  return location.assign;
}
