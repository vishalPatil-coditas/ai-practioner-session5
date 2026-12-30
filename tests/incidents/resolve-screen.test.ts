// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "@/components/announcer";
import { EditableField } from "@/components/conflict/editable-field";
import { clearAllDrafts, draftKey } from "@/components/drafts/use-draft";
import { IncidentActions } from "@/components/incident/actions";
import { ResolveButton } from "@/components/incident/resolve-button";
import { reply } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const UNSAVED = "This incident was resolved. Reopen it to save.";
const RESOLVED = "This incident is resolved. Reopen it to make changes.";

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  clearAllDrafts();
});

const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${String(url)}`);
const refusal = (code: string) => reply(409, { error: { code, message: "Refused." } });

describe("Resolve and Reopen", () => {
  const button = (status: "open" | "resolved") =>
    createElement(Announcer, null, createElement(ResolveButton, { incidentId: "i1", status }));

  it("F07-TC05 asks first, and cancelling sends nothing", async () => {
    render(button("open"));
    await press("Resolve");
    expect(screen.getByRole("alertdialog").textContent).toContain("Resolve incident?");
    await press("Cancel");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("F07-TC05 goes to the postmortem once resolved, and refreshes once reopened", async () => {
    fetchMock.mockImplementation(async () => reply(200, {}));
    const { rerender } = render(button("open"));
    await press("Resolve");
    await press("Resolve");
    expect(router.push).toHaveBeenCalledWith("/incidents/i1/postmortem");

    rerender(button("resolved"));
    await press("Reopen");
    await press("Reopen");
    expect(router.refresh).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(calls()).toEqual(["POST /api/incidents/i1/resolve", "POST /api/incidents/i1/reopen"]);
  });

  it("F07-TC05 keeps the dialog open with the reason when the request fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    render(button("open"));
    await press("Resolve");
    await press("Resolve");

    expect(screen.getByRole("alertdialog").textContent).toContain("Could not reach the server.");
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each([
    ["open", "resolved", "Resolve", "incident_resolved", "This incident was already resolved."],
    ["resolved", "open", "Reopen", "incident_open", "This incident was already reopened."],
  ] as const)(
    "F07-TC04 F07-TC08 refreshes and says so when an %s incident is %s by then",
    async (before, after, name, code, message) => {
      fetchMock.mockResolvedValue(refusal(code));
      const { rerender } = render(button(before));
      await press(name);
      // The live update has not arrived yet: the refresh brings it.
      await press(name);
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(router.refresh).toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();

      rerender(button(after));
      expect(screen.getByText(message)).toBeTruthy();
      // Gone once the incident changes back, and not said again when someone else changes it.
      rerender(button(before));
      expect(screen.queryByText(message)).toBeNull();
      rerender(button(after));
      expect(screen.queryByText(message)).toBeNull();
    },
  );

  it("F07-TC04 keeps its question while the incident changes behind the open dialog", async () => {
    fetchMock.mockResolvedValue(refusal("incident_resolved"));
    const { rerender } = render(button("open"));
    await press("Resolve");
    rerender(button("resolved"));
    expect(screen.getByRole("alertdialog").textContent).toContain("Resolve incident?");

    await press("Resolve");
    expect(calls()).toEqual(["POST /api/incidents/i1/resolve"]);
    expect(screen.getByText("This incident was already resolved.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reopen" })).toBeTruthy();
  });
});

describe("unsaved text when the incident is resolved", () => {
  const key = draftKey("u1", "i1", "impact");
  const field = (resolved: boolean) =>
    createElement(
      Announcer,
      null,
      createElement(EditableField, {
        label: "Impact",
        draftKey: key,
        current: { value: "Slow", version: 1 },
        canEdit: !resolved,
        incidentResolved: resolved,
        send: vi.fn(),
      }),
    );

  it("F07-TC12 says why at once, without a save having been refused", async () => {
    const { rerender } = render(field(false));
    await press("Edit impact");
    fireEvent.change(screen.getByRole("textbox", { name: "Impact" }), {
      target: { value: "Half fail" },
    });

    rerender(field(true));
    expect(screen.getByRole("alert").textContent).toBe(UNSAVED);
    expect(screen.getByText("Half fail")).toBeTruthy();

    rerender(field(false));
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("Half fail");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("F07-TC11 says nothing where nothing was typed", () => {
    render(field(true));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a drop-down taken away by a resolve", () => {
  const block = (resolved: boolean) =>
    createElement(
      Announcer,
      null,
      createElement(IncidentActions, {
        incidentId: "i1",
        userId: "u1",
        actions: [
          {
            id: "a1",
            description: "Roll back",
            owner: { id: "u1", name: "Mia", active: true },
            status: "todo",
            createdBy: { id: "u1", name: "Mia" },
            createdAt: "2027-01-05T09:00:00.000Z",
            version: 1,
          },
        ],
        members: resolved ? null : [{ id: "u1", name: "Mia" }],
        resolved,
        revision: 1,
      }),
    );
  const select = () => screen.getByLabelText<HTMLSelectElement>("Status of: Roll back");

  it("F07-TC12 is explained when it had focus", () => {
    const { rerender } = render(block(false));
    act(() => select().focus());
    rerender(block(true));
    expect(screen.getByText(RESOLVED)).toBeTruthy();
  });

  it("F07-TC12 is not mentioned once focus had left it", () => {
    const { rerender } = render(block(false));
    act(() => select().focus());
    act(() => select().blur());
    rerender(block(true));
    expect(screen.queryByText(RESOLVED)).toBeNull();
  });

  it("F07-TC12 is not explained again at a later resolve when nothing has focus", () => {
    const { rerender } = render(block(false));
    act(() => select().focus());
    rerender(block(true));
    rerender(block(false));
    rerender(block(true));
    expect(screen.queryByText(RESOLVED)).toBeNull();
  });

  it("F07-TC12 a refused change is not mentioned again at a later resolve", async () => {
    fetchMock.mockResolvedValue(refusal("incident_resolved"));
    const { rerender } = render(block(false));
    await act(async () => void fireEvent.change(select(), { target: { value: "done" } }));
    rerender(block(true));
    expect(screen.getByText(RESOLVED)).toBeTruthy();

    rerender(block(false));
    rerender(block(true));
    expect(screen.queryByText(RESOLVED)).toBeNull();
  });

  it("F07-TC12 is explained when only the window had lost focus", () => {
    const { rerender } = render(block(false));
    act(() => select().focus());
    // The browser reports a blur, and the drop-down is still the active element.
    fireEvent.focusOut(select());
    rerender(block(true));
    expect(screen.getByText(RESOLVED)).toBeTruthy();
  });
});
