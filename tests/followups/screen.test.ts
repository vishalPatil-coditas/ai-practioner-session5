// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FollowUpList } from "@/app/(app)/follow-ups/follow-up-list";
import { RefetchOnCheck } from "@/app/(app)/follow-ups/refetch-on-check";
import { LiveProvider } from "@/components/live/live-provider";
import { resetDb } from "../helpers/db";
import { reply } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("follow-ups screen", () => {
  it("says when there are no follow-ups and nothing is past due", async () => {
    await resetDb();

    const html = renderToStaticMarkup(await FollowUpList({ canComplete: true }));

    expect(html).toContain("No follow-ups past due yet");
    expect(html).toContain(">No follow-ups<");
    expect(html).not.toContain("<table");
  });

  it("fetches again after every good check, though nothing has changed, but not after a failed one", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(reply(200, { token: "1.1" }));
    vi.stubGlobal("fetch", fetchMock);
    const tick = () => act(() => vi.advanceTimersByTimeAsync(10_000));
    const children = createElement(RefetchOnCheck);
    const props = { url: "/api/incidents/revision", token: "1.1", children };
    render(createElement(LiveProvider, props));
    expect(router.refresh).not.toHaveBeenCalled();

    await tick();
    await tick();
    expect(router.refresh).toHaveBeenCalledTimes(2);

    // A refresh that gets no answer would reload the page.
    fetchMock.mockRejectedValue(new TypeError("offline"));
    await tick();
    await tick();
    await tick();
    expect(router.refresh).toHaveBeenCalledTimes(2);

    fetchMock.mockResolvedValue(reply(200, { token: "1.1" }));
    await tick();
    expect(router.refresh).toHaveBeenCalledTimes(3);
  });
});
