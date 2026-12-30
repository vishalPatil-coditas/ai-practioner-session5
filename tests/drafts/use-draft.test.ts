// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearAllDrafts, draftKey, useDraft } from "@/components/drafts/use-draft";

const key = draftKey("u1", "i1", "impact");

const warnsOnClose = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  clearAllDrafts();
  window.sessionStorage.clear();
});

describe("drafts", () => {
  it("F03-TC15 restores the text and its version after unmounting, until cleared", () => {
    const first = renderHook(() => useDraft(key));
    expect(first.result.current.draft).toBeNull();
    act(() => first.result.current.setDraft("Checkout fails", 3));
    first.unmount();

    const second = renderHook(() => useDraft(key));
    expect(second.result.current.draft).toEqual({ text: "Checkout fails", baseVersion: 3 });
    act(() => second.result.current.clear());
    expect(second.result.current.draft).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
  });

  it("F03-TC15 keys drafts by user, incident and field", () => {
    const keys = [
      draftKey("u1", "i1", "impact"),
      draftKey("u2", "i1", "impact"),
      draftKey("u1", "i2", "impact"),
      draftKey("u1", "i1", "note"),
    ];
    expect(new Set(keys).size).toBe(4);
  });

  it("F03-TC15 drops an emptied composer but keeps an emptied edit", () => {
    const { result } = renderHook(() => useDraft(key));
    act(() => result.current.setDraft("a"));
    act(() => result.current.setDraft(""));
    expect(result.current.draft).toBeNull();

    act(() => result.current.setDraft("", 2));
    expect(result.current.draft).toEqual({ text: "", baseVersion: 2 });
  });

  it("F03-TC15 renders no draft on the server", () => {
    window.sessionStorage.setItem(key, JSON.stringify({ text: "kept" }));
    const Probe = () => createElement("p", null, useDraft(key).draft?.text ?? "none");
    expect(renderToString(createElement(Probe))).toBe("<p>none</p>");
  });

  it("F03-TC15 still shows what is typed when the browser will not store it", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("", "QuotaExceededError");
    });
    const { result } = renderHook(() => useDraft(key));
    act(() => result.current.setDraft("typed"));
    expect(result.current.draft).toEqual({ text: "typed" });
    expect(warnsOnClose()).toBe(true);

    act(() => clearAllDrafts());
    expect(result.current.draft).toBeNull();
  });

  it("F03-TC16 warns on closing only while a draft exists", () => {
    const { result } = renderHook(() => useDraft(key));
    expect(warnsOnClose()).toBe(false);
    act(() => result.current.setDraft("typed"));
    expect(warnsOnClose()).toBe(true);
    act(() => result.current.clear());
    expect(warnsOnClose()).toBe(false);
  });

  it("F03-TC17 clears every draft and nothing else", () => {
    window.sessionStorage.setItem("other", "kept");
    const { result } = renderHook(() => [useDraft(key), useDraft(draftKey("u2", "new", "title"))]);
    act(() => result.current.forEach((item) => item.setDraft("typed")));

    act(() => clearAllDrafts());

    expect(result.current.map((item) => item.draft)).toEqual([null, null]);
    expect(Object.keys(window.sessionStorage)).toEqual(["other"]);
  });
});
