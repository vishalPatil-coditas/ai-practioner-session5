// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SignInForm } from "@/app/(auth)/sign-in/sign-in-form";
import { SignOutButton } from "@/components/app-shell/sign-out-button";
import { draftKey } from "@/components/drafts/use-draft";
import { reply, stubLocation } from "../helpers/browser";

const fetchMock = vi.fn<typeof fetch>();
const click = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));

beforeEach(() => vi.stubGlobal("fetch", fetchMock));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  window.sessionStorage.clear();
});

describe("sign-out", () => {
  const key = draftKey("u1", "new", "title");

  it("F03-TC17 clears drafts, then leaves", async () => {
    window.sessionStorage.setItem(key, JSON.stringify({ text: "Checkout is down" }));
    fetchMock.mockResolvedValue(reply(200, {}));
    const assign = stubLocation("/account");
    render(createElement(SignOutButton));

    await click("Sign out");

    expect(window.sessionStorage.getItem(key)).toBeNull();
    expect(assign).toHaveBeenCalledWith("/sign-in");
  });

  it("F03-TC17 keeps drafts when signing out fails", async () => {
    window.sessionStorage.setItem(key, JSON.stringify({ text: "Checkout is down" }));
    fetchMock.mockRejectedValue(new TypeError("offline"));
    render(createElement(SignOutButton));

    await click("Sign out");

    expect(window.sessionStorage.getItem(key)).not.toBeNull();
  });
});

describe("after sign-in", () => {
  it.each([
    ["/incidents/1", "member", "/incidents/1"],
    ["/incidents/1", "viewer", "/incidents/1"],
    [null, "member", "/incidents"],
    [null, "viewer", "/status"],
    ["//evil.example", "viewer", "/status"],
  ])("F03-TC20 with next %s a %s lands on %s", async (next, role, landing) => {
    fetchMock.mockResolvedValue(reply(200, { user: { role } }));
    const assign = stubLocation("/sign-in");
    render(createElement(SignInForm, { next }));

    await click("Sign in");

    expect(assign).toHaveBeenCalledWith(landing);
  });
});
