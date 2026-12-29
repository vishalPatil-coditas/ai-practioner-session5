// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "@/components/announcer";
import { FreshnessIndicator } from "@/components/live/freshness-indicator";
import { LiveProvider, useLive } from "@/components/live/live-provider";
import { reply } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const fetchMock = vi.fn<typeof fetch>();
const tick = (ms = 10_000) => act(() => vi.advanceTimersByTimeAsync(ms));

function provider(token: string, ...children: ReactNode[]) {
  const props = { url: "/api/incidents/1/revision", token, children };
  return createElement(LiveProvider, props);
}

/** A server page: the token it was rendered with, an indicator and something typed into. */
const page = (token: string) =>
  provider(
    token,
    createElement(FreshnessIndicator, { key: "indicator" }),
    createElement("input", { key: "input", "aria-label": "Note" }),
  );

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 0, 5, 14, 32) });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("live provider", () => {
  it("F03-TC08 shows the banner and indicator while checks fail, then clears both", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    render(page("1"));
    expect(screen.getByText("Live · updated just now")).toBeTruthy();

    await tick();
    expect(screen.queryByText(/Not updating/)).toBeNull();
    await tick();
    expect(screen.getByText("Not updating. Last updated 14:32")).toBeTruthy();
    expect(screen.getByText("Not updating · last updated 14:32")).toBeTruthy();

    fetchMock.mockResolvedValue(reply(200, { token: "1" }));
    await tick();
    expect(screen.queryByText(/Not updating/)).toBeNull();
    expect(screen.getByText("Live · updated just now")).toBeTruthy();
  });

  it("F03-TC04 refreshes, announces once applied, and leaves typing alone", async () => {
    fetchMock.mockResolvedValue(reply(200, { token: "2" }));
    const { rerender } = render(page("1"), { wrapper: Announcer });
    const input = screen.getByLabelText<HTMLInputElement>("Note");
    input.focus();
    input.value = "half typed";

    await tick();
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(screen.queryByText("Updated with the latest changes")).toBeNull();

    rerender(page("2"));
    expect(screen.getByText("Updated with the latest changes")).toBeTruthy();
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("half typed");

    await tick();
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it("F03-TC05 lets a component ask for a check at once", async () => {
    fetchMock.mockResolvedValue(reply(200, { token: "1" }));
    const Ask = () => createElement("button", { onClick: useLive().checkNow }, "Check");
    render(provider("1", createElement(Ask, { key: "ask" })));

    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Check" })));

    expect(fetchMock).toHaveBeenCalledWith("/api/incidents/1/revision", expect.anything());
  });

  it("F03-TC04 does not announce a change the page already had", () => {
    const { rerender } = render(page("1"), { wrapper: Announcer });
    rerender(page("2"));
    expect(screen.queryByText("Updated with the latest changes")).toBeNull();
  });
});
