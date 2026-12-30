// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "@/components/announcer";
import { clearAllDrafts, draftKey, readDraft } from "@/components/drafts/use-draft";
import { FollowUpsBlock } from "@/components/follow-ups/follow-ups-block";
import type { FollowUpView } from "@/lib/follow-ups";
import { reply } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const WARNING = "Do not paste passwords, keys or customer data.";
const ALREADY_DONE = "This follow-up was already done.";
const members = [{ id: "u2", name: "Sam" }];
const key = draftKey("u1", "i1", "follow-up");
const fetchMock = vi.fn<typeof fetch>();

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  clearAllDrafts();
});

const followUp = (over: Partial<FollowUpView> = {}): FollowUpView => ({
  id: "f1",
  description: "Add an alert",
  owner: { id: "u2", name: "Sam", active: true },
  dueDate: "2027-01-08",
  completedAt: null,
  state: "open",
  version: 1,
  ...over,
});

const done = (over: Partial<FollowUpView> = {}) =>
  followUp({ state: "done", completedAt: "2026-12-19T12:00:00.000Z", version: 2, ...over });

function block(followUps: FollowUpView[], canEdit = true) {
  vi.stubGlobal("fetch", fetchMock);
  return createElement(
    Announcer,
    null,
    createElement(FollowUpsBlock, {
      incidentId: "i1",
      userId: "u1",
      followUps,
      members: canEdit ? members : null,
    }),
  );
}

const description = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: /follow-up/i });
const owner = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Owner" });
const due = () => screen.getByLabelText<HTMLInputElement>("Due date");
const rows = () => screen.queryAllByRole("listitem");
const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
/** What a screen reader says after the control's name. */
const describedBy = (element: HTMLElement) =>
  element
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => document.getElementById(id)!.textContent)
    .join(" ");

function type(text: string, ownerId = "u2", date = "2027-01-08") {
  fireEvent.change(description(), { target: { value: text } });
  fireEvent.change(owner(), { target: { value: ownerId } });
  fireEvent.change(due(), { target: { value: date } });
}

const sent = () =>
  fetchMock.mock.calls.map(([url, init]) => [url, init!.method, JSON.parse(String(init!.body))]);

const refusal = (status: number, code: string, message: string, extra: object = {}) =>
  reply(status, { error: { code, message, ...extra } });

const conflict = () =>
  refusal(409, "conflict", "Changed.", { current: { value: true, version: 2 } });

describe("follow-ups block", () => {
  it("lists each follow-up with owner, due date and status, in the order given", () => {
    const gone = { id: "u3", name: "Jo", active: false };
    render(
      block([
        followUp({ id: "f1", description: "First", state: "overdue", dueDate: "2026-09-01" }),
        followUp({ id: "f2", description: "Second", owner: gone }),
        done({ id: "f3", description: "Third" }),
      ]),
    );

    const [first, second, third] = rows();
    expect(first!.textContent).toContain("FirstOwner: Sam · Due 1 Sep 2026Overdue");
    expect(second!.textContent).toContain("SecondOwner: Jo (deactivated) · Due 8 Jan 2027Open");
    expect(third!.textContent).toContain("Done 19 Dec 2026");
    expect(within(third!).queryByRole("button")).toBeNull();
    expect(screen.getByRole("button", { name: "Mark done: First" })).toBeTruthy();
  });

  it("gives the completion day of the team time zone, as the export does", () => {
    // 20:00 UTC on the 19th is 01:30 on the 20th in Asia/Kolkata.
    render(block([done({ completedAt: "2026-12-19T20:00:00.000Z" })]));
    expect(rows()[0]!.textContent).toContain("Done 20 Dec 2026");
  });

  it("says when there are none, and gives a viewer no controls", () => {
    render(block([]));
    expect(screen.getByText("No follow-ups yet")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add follow-up" })).toBeTruthy();
    cleanup();

    const { rerender } = render(block([], false));
    expect(screen.getByText("None recorded")).toBeTruthy();
    rerender(block([followUp()], false));
    expect(rows()).toHaveLength(1);
    for (const role of ["button", "textbox", "combobox"]) {
      expect(screen.queryByRole(role)).toBeNull();
    }
  });

  it("F08-TC22 carries the secrets warning and shows HTML as the text it is", () => {
    const text = '<img src="x" onerror="alert(1)"> **bold**';
    const { container } = render(block([followUp({ description: text })]));

    expect(describedBy(description())).toBe(WARNING);
    expect(screen.getByText(text)).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("adding a follow-up", () => {
  it("posts the description, owner and date, then empties the form", async () => {
    render(block([]));
    type("Document the restart");
    fetchMock.mockResolvedValue(reply(201, {}));
    await press("Add follow-up");

    expect(sent()).toEqual([
      [
        "/api/incidents/i1/postmortem/follow-ups",
        "POST",
        { description: "Document the restart", ownerId: "u2", dueDate: "2027-01-08" },
      ],
    ]);
    expect([description().value, owner().value, due().value]).toEqual(["", "", ""]);
    expect(readDraft(key)).toBeNull();
    expect(router.refresh).toHaveBeenCalled();
  });

  it("puts each refusal under its field and focuses the first", async () => {
    render(block([]));
    const fields = {
      ownerId: "Choose an active member.",
      dueDate: "Enter a real date as YYYY-MM-DD.",
    };
    fetchMock.mockResolvedValue(refusal(422, "invalid", "Check the fields.", { fields }));
    fireEvent.change(description(), { target: { value: "Add an alert" } });
    await press("Add follow-up");

    // Nothing chosen is sent as it is, so that the server names what is missing.
    expect(sent()[0]![2]).toEqual({ description: "Add an alert", ownerId: null, dueDate: "" });
    expect(describedBy(owner())).toBe(fields.ownerId);
    expect(describedBy(due())).toBe(fields.dueDate);
    expect(document.activeElement).toBe(owner());
    expect(description().value).toBe("Add an alert");
  });

  it("keeps everything typed and offers Retry when the server cannot be reached", async () => {
    render(block([]));
    type("Add an alert");
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await press("Add follow-up");

    expect(screen.getByRole("alert").textContent).toContain("Could not reach the server.");
    expect([description().value, owner().value, due().value]).toEqual([
      "Add an alert",
      "u2",
      "2027-01-08",
    ]);
    fetchMock.mockResolvedValue(reply(201, {}));
    await press("Retry");
    expect(sent()[1]).toEqual(sent()[0]);
    expect(description().value).toBe("");
  });

  it("F08-TC24 keeps a half-typed follow-up when the list changes, and after leaving", () => {
    const { rerender, unmount } = render(block([followUp()]));
    type("Half typed");

    rerender(block([done()]));
    expect(rows()[0]!.textContent).toContain("Done");
    expect([description().value, owner().value, due().value]).toEqual([
      "Half typed",
      "u2",
      "2027-01-08",
    ]);

    unmount();
    render(block([done()]));
    expect(description().value).toBe("Half typed");
  });

  it("keeps unsaved text on screen for someone who may no longer write", () => {
    const { rerender } = render(block([]));
    fireEvent.change(description(), { target: { value: "Half typed" } });
    rerender(block([], false));

    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Half typed")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Discard" })).toBeTruthy();
  });
});

describe("marking done", () => {
  const button = () => screen.getByRole("button", { name: "Mark done: Add an alert" });
  const click = () =>
    act(async () => {
      button().focus();
      fireEvent.click(button());
    });

  it("sends the version read, stays busy until the row shows done, and keeps focus", async () => {
    fetchMock.mockResolvedValue(reply(200, {}));
    const { rerender } = render(block([followUp()]));
    await click();

    expect(sent()).toEqual([
      ["/api/incidents/i1/postmortem/follow-ups/f1", "PATCH", { done: true, version: 1 }],
    ]);
    expect(screen.getByRole("status").textContent).toBe("Follow-up marked done");
    expect(router.refresh).toHaveBeenCalled();
    expect(button().getAttribute("aria-busy")).toBe("true");
    await click();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    rerender(block([done()]));
    expect(screen.queryByRole("button", { name: /^Mark done/ })).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Marked done"));
  });

  it("on a conflict says it was already done and refreshes the row", async () => {
    fetchMock.mockResolvedValue(conflict());
    const { rerender } = render(block([followUp()]));
    await click();

    const row = within(rows()[0]!);
    expect(row.getByText(ALREADY_DONE)).toBe(document.activeElement);
    expect(row.queryByRole("button")).toBeNull();
    expect(router.refresh).toHaveBeenCalled();

    rerender(block([done()]));
    expect(row.getByText(ALREADY_DONE)).toBeTruthy();
    expect(row.getByText("Done 19 Dec 2026")).toBeTruthy();
  });

  it.each([
    ["a pointer", 1, true],
    ["the keyboard", 0, false],
  ])("after %s click scrolls to the moved row only for the keyboard", async (_, detail, stay) => {
    fetchMock.mockResolvedValue(reply(200, {}));
    const { rerender } = render(block([followUp()]));
    await act(async () => {
      button().focus();
      fireEvent.click(button(), { detail });
    });
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    rerender(block([done()]));

    expect(document.activeElement).toBe(screen.getByText("Marked done"));
    expect(focus).toHaveBeenCalledWith({ preventScroll: stay });
    focus.mockRestore();
  });

  it("keeps focus in the row, without scrolling, when someone else finishes it", () => {
    const { rerender } = render(block([followUp()]));
    act(() => button().focus());
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    rerender(block([done()]));

    expect(document.activeElement).toBe(screen.getByText(ALREADY_DONE));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(fetchMock).not.toHaveBeenCalled();
    focus.mockRestore();
  });

  it("says nothing about a row finished elsewhere once its button has lost focus", () => {
    const { rerender } = render(block([followUp()]));
    act(() => button().focus());
    act(() => description().focus());
    rerender(block([done()]));

    expect(screen.queryByText(ALREADY_DONE)).toBeNull();
    expect(document.activeElement).toBe(description());
  });

  it("offers Retry when the server cannot be reached, and says why a refusal was final", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    render(block([followUp()]));
    await click();
    expect(screen.getByRole("alert").textContent).toContain("Could not reach the server.");

    fetchMock.mockResolvedValue(
      refusal(403, "forbidden", "Your role can read but not change this"),
    );
    await press("Retry: Add an alert");
    expect(screen.getByRole("alert").textContent).toBe("Your role can read but not change this");
    expect(button().getAttribute("aria-busy")).toBeNull();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
