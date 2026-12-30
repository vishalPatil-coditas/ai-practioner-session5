// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FilterBar } from "@/app/(app)/incidents/filter-bar";
import { type FilterValues, NO_FILTERS } from "@/app/(app)/incidents/filter-values";
import { reply, stubLocation } from "../helpers/browser";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const server = vi.fn<typeof fetch>();
const answer = reply(200, { token: "1.0" });

const bar = (applied: Partial<FilterValues> = {}) =>
  createElement(FilterBar, { applied: { ...NO_FILTERS, ...applied } });

const box = () => screen.getByLabelText<HTMLInputElement>("Search title");
const status = () => screen.getByLabelText<HTMLSelectElement>("Status");
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const type = (text: string) =>
  act(async () => void fireEvent.change(box(), { target: { value: text } }));
const choose = (value: string) =>
  act(async () => void fireEvent.change(status(), { target: { value } }));
const wentTo = () => router.replace.mock.calls.map(([path]) => path);
/** As the navigation link to the list, which jsdom cannot follow itself. */
async function followListLink() {
  const link = document.body.appendChild(document.createElement("a"));
  link.href = "/incidents";
  link.addEventListener("click", (event) => event.preventDefault());
  await act(async () => void fireEvent.click(link));
  link.remove();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", server);
  server.mockResolvedValue(answer);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("filter bar", () => {
  it("applies the search once typing has stopped for 300 ms", async () => {
    render(bar());

    await type("che");
    await pass(299);
    await type("check ");
    await pass(299);
    expect(server).not.toHaveBeenCalled();
    await pass(1);

    expect(wentTo()).toEqual(["/incidents?q=check"]);
    expect(box().value).toBe("check ");
  });

  it("ignores an older answer that arrives after a newer one", async () => {
    let late = () => {};
    server.mockImplementationOnce(
      () => new Promise<Response>((resolve) => (late = () => resolve(answer))),
    );
    render(bar());

    await choose("open");
    await choose("resolved");
    await act(async () => late());

    expect(wentTo()).toEqual(["/incidents?status=resolved"]);
  });

  it("keeps newer typing when its own results arrive, and follows Back", async () => {
    const view = render(bar());
    await type("pay");
    await pass(300);
    await type("payments");

    view.rerender(bar({ q: "pay" }));
    expect(box().value).toBe("payments");
    await pass(300);
    view.rerender(bar({ q: "payments" }));
    expect(box().value).toBe("payments");

    // The address changes without the bar having asked, and a search is still waiting.
    await type("payments are");
    view.rerender(bar({ status: "open" }));
    await pass(300);

    expect([box().value, status().value]).toEqual(["", "open"]);
    expect(wentTo()).toEqual(["/incidents?q=pay", "/incidents?q=payments"]);
  });

  it("follows Back to an address whose results it dropped by changing back", async () => {
    const view = render(bar({ status: "open" }));
    await choose("");
    // Before the first results arrive, so they never do.
    await choose("open");

    view.rerender(bar());

    expect(status().value).toBe("");
  });

  it("puts the controls back when the link to the list leads to where we are", async () => {
    const view = render(bar());
    await type("one");
    await followListLink();
    await pass(300);
    expect(box().value).toBe("");
    expect(server).not.toHaveBeenCalled();

    // The link also drops results that are on the way, so that address is no longer ours.
    await choose("open");
    await followListLink();
    expect(status().value).toBe("");
    view.rerender(bar({ status: "open" }));
    expect(status().value).toBe("open");
  });

  it("returns to what was asked for after signing in again", async () => {
    const assign = stubLocation("/incidents?q=old");
    server.mockResolvedValue(reply(401, { error: { code: "unauthorized", message: "Sign in." } }));
    render(bar({ q: "old" }));

    await type("new");
    await pass(300);

    expect(assign).toHaveBeenCalledWith(`/sign-in?next=${encodeURIComponent("/incidents?q=new")}`);
  });

  it("drops the waiting search when a link is followed or the screen is left", async () => {
    const link = document.body.appendChild(document.createElement("a"));
    const view = render(bar());

    await type("one");
    await act(async () => void fireEvent.click(link));
    await pass(300);
    expect(server).not.toHaveBeenCalled();

    await type("two");
    view.unmount();
    await pass(300);
    expect(server).not.toHaveBeenCalled();
    link.remove();
  });
});
