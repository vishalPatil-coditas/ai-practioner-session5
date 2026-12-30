// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/components/api-client";
import { clearAllDrafts, draftKey } from "@/components/drafts/use-draft";
import { reply, stubLocation } from "../helpers/browser";

const fetchMock = vi.fn<typeof fetch>();
const unauthorized = reply(401, { error: { code: "unauthorized", message: "Sign in." } });

const warnsOnClose = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

beforeEach(() => vi.stubGlobal("fetch", fetchMock));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  clearAllDrafts();
});

describe("ended session", () => {
  it("F03-TC19 goes to sign-in and back without an unload warning, keeping drafts", async () => {
    const key = draftKey("u1", "new", "title");
    window.sessionStorage.setItem(key, JSON.stringify({ text: "Checkout is down" }));
    expect(warnsOnClose()).toBe(true);

    fetchMock.mockResolvedValue(unauthorized);
    const assign = stubLocation("/incidents/new?from=list");
    const result = await apiFetch("/api/incidents", { method: "POST" });

    expect(result).toMatchObject({ ok: false, status: 401 });
    expect(assign).toHaveBeenCalledWith("/sign-in?next=%2Fincidents%2Fnew%3Ffrom%3Dlist");
    vi.unstubAllGlobals();
    expect(warnsOnClose()).toBe(false);
    expect(window.sessionStorage.getItem(key)).toContain("Checkout is down");
  });

  it("F03-TC19 stays on the page when a sign-in attempt is refused", async () => {
    fetchMock.mockResolvedValue(unauthorized);
    const assign = stubLocation("/sign-in");
    await apiFetch("/api/auth/sign-in/email", { method: "POST" });
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("time-out", () => {
  const abortedBy = (signal: AbortSignal | null | undefined) =>
    new Promise<never>((_resolve, reject) =>
      signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError"))),
    );

  it.each([
    ["no response", (signal?: AbortSignal | null) => abortedBy(signal)],
    [
      "headers but no body",
      async (signal?: AbortSignal | null) =>
        ({ ok: true, status: 200, json: () => abortedBy(signal) }) as unknown as Response,
    ],
  ])("F03-TC21 reports %s within 5 seconds as a network error", async (_name, respond) => {
    vi.useFakeTimers();
    fetchMock.mockImplementation((_url, init) => respond(init?.signal));
    const result = apiFetch("/api/incidents/1");
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(result).resolves.toMatchObject({ ok: false, status: 0, code: "network" });
  });
});
