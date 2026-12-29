// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPoller, type LiveStatus } from "@/components/live/poller";
import { reply } from "../helpers/browser";

const fetchMock = vi.fn<typeof fetch>();
const answers = (token: string) => fetchMock.mockResolvedValue(reply(200, { token }));
const fails = () => fetchMock.mockRejectedValue(new TypeError("offline"));
const tick = (ms = 10_000) => vi.advanceTimersByTimeAsync(ms);

let shown = "1";
const onChange = vi.fn();
const statuses: LiveStatus[] = [];
let poller: ReturnType<typeof createPoller>;

const stale = () => statuses.at(-1)?.stale ?? false;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  shown = "1";
  statuses.length = 0;
  poller = createPoller({
    url: "/api/incidents/revision",
    token: () => shown,
    onChange,
    onStatus: (status) => statuses.push(status),
  });
});

afterEach(() => {
  poller.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("poller", () => {
  it("F03-TC04 refreshes on a new token, and again if the refresh did not apply", async () => {
    answers("1");
    await tick(9_999);
    expect(fetchMock).not.toHaveBeenCalled();
    await tick(1);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();

    answers("2");
    await tick();
    expect(onChange).toHaveBeenCalledTimes(1);
    await tick();
    expect(onChange).toHaveBeenCalledTimes(2);

    shown = "2";
    await tick();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("F03-TC05 checks at once when the tab is shown or the connection returns", async () => {
    answers("1");
    document.dispatchEvent(new Event("visibilitychange"));
    await tick(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event("online"));
    await tick(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // The interval counts from the end of the last check.
    await tick(9_999);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await tick(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("F03-TC05 does not check while the tab is being hidden", async () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await tick(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("F03-TC05 never has two checks in flight, and runs the asked one afterwards", async () => {
    let answer: (response: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    answers("1");

    poller.checkNow();
    poller.checkNow();
    window.dispatchEvent(new Event("online"));
    await tick(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    answer(reply(200, { token: "1" }));
    await tick(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("F03-TC06 is not updating after two failures in a row, and live again on success", async () => {
    fails();
    await tick();
    expect(stale()).toBe(false);
    await tick();
    expect(stale()).toBe(true);

    answers("1");
    await tick();
    expect(stale()).toBe(false);

    // One failure after a success starts the count again.
    fails();
    await tick();
    expect(stale()).toBe(false);
  });

  it("F03-TC06 is not updating at once when the browser goes offline", async () => {
    answers("1");
    await tick();
    const lastSuccess = statuses.at(-1)?.lastUpdatedAt;

    window.dispatchEvent(new Event("offline"));
    expect(statuses.at(-1)).toEqual({ stale: true, lastUpdatedAt: lastSuccess });
  });

  it("F03-TC06 ignores an answer that was in flight when the browser went offline", async () => {
    let answer: (response: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    poller.checkNow();
    window.dispatchEvent(new Event("offline"));
    answer(reply(200, { token: "2" }));
    await tick(0);

    expect(stale()).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("F03-TC06 counts no answer within 5 seconds as a failure", async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError"))),
        ),
    );
    await tick(10_000 + 4_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await tick(1);
    await tick(10_000 + 5_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(stale()).toBe(true);
  });

  it.each([
    ["a server error", reply(500, {})],
    ["a missing incident", reply(404, {})],
    ["an answer without a token", reply(200, null)],
  ])("F03-TC06 counts %s as a failure and keeps checking", async (_name, response) => {
    fetchMock.mockResolvedValue(response);
    await tick();
    await tick();
    expect(stale()).toBe(true);
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("F03-TC05 stops checking and listening when stopped", async () => {
    poller.stop();
    window.dispatchEvent(new Event("online"));
    document.dispatchEvent(new Event("visibilitychange"));
    await tick(60_000);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
