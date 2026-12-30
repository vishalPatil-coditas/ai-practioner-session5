// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "@/components/announcer";
import type { ApiResult } from "@/components/api-client";
import { clearAllDrafts, draftKey, readDraft } from "@/components/drafts/use-draft";
import { FreeTextArea } from "@/components/free-text-area";
import { IncidentActions } from "@/components/incident/actions";
import { IncidentAttempts } from "@/components/incident/attempts";
import { EntryForm } from "@/components/incident/entry-form";
import { Timeline } from "@/components/timeline/timeline";
import type { ActionStatus, ActionView } from "@/lib/current-picture";
import type { TimelineView } from "@/lib/incidents";
import { conflicted, failed, offline, reply, saved } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const WARNING = "Do not paste passwords, keys or customer data.";
const UNSAVED = "This incident was resolved. Reopen it to save.";
const key = draftKey("u1", "i1", "note");

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  clearAllDrafts();
});

const box = (name: string) => screen.getByRole<HTMLTextAreaElement>("textbox", { name });
const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
/** What a screen reader says after the control's name. */
const description = (element: HTMLElement) =>
  element
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => document.getElementById(id)!.textContent)
    .join(" ");

describe("free-text area", () => {
  it("F04-TC23 carries the warning while empty, while typed in and when invalid", () => {
    const { rerender } = render(createElement(FreeTextArea, { label: "What was tried" }));
    const field = box("What was tried");
    expect(description(field)).toBe(WARNING);
    expect(field.getAttribute("aria-invalid")).toBeNull();

    fireEvent.change(field, { target: { value: "Restarted it" } });
    expect(description(field)).toBe(WARNING);

    rerender(createElement(FreeTextArea, { label: "What was tried", error: "Say more." }));
    expect(description(field)).toBe(`${WARNING} Say more.`);
    expect(field.getAttribute("aria-invalid")).toBe("true");
  });

  it("F04-TC23 keeps the warning and the error when a caller adds a description", () => {
    const hint = createElement("p", { id: "hint" }, "Sent by email.");
    const field = createElement(FreeTextArea, {
      label: "Update",
      error: "Say more.",
      "aria-describedby": "hint",
    });
    render(createElement("div", null, hint, field));
    expect(description(box("Update"))).toBe(`${WARNING} Say more. Sent by email.`);
  });
});

describe("entry form", () => {
  const send = vi.fn<(text: string) => Promise<ApiResult<unknown>>>();
  const form = (canEdit = true, resolved = false) =>
    createElement(
      Announcer,
      null,
      createElement(EntryForm, {
        draftKey: key,
        label: "Note or link",
        submitLabel: "Add to timeline",
        textField: "text",
        canEdit,
        resolved,
        send,
      }),
    );
  const type = (value: string) => fireEvent.change(box("Note or link"), { target: { value } });

  it("keeps the text until it has been added, offering Retry after a failure", async () => {
    render(form());
    type("Paged the team");
    expect(readDraft(key)).toEqual({ text: "Paged the team" });

    send.mockResolvedValueOnce(offline);
    await press("Add to timeline");
    expect(screen.getByRole("alert").textContent).toBe("Could not reach the server.");
    expect(box("Note or link").value).toBe("Paged the team");

    send.mockResolvedValueOnce(saved);
    await press("Retry");
    expect(send).toHaveBeenLastCalledWith("Paged the team");
    expect(box("Note or link").value).toBe("");
    expect(readDraft(key)).toBeNull();
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toBe("Saved");
  });

  it("puts the server's message under the field and focuses it", async () => {
    const message = "Enter a note or link.";
    send.mockResolvedValue({
      ...failed(422, "invalid", "Check the fields."),
      fields: { text: message },
    } as ApiResult<unknown>);
    render(form());
    await press("Add to timeline");

    const field = box("Note or link");
    expect(description(field)).toBe(`${WARNING} ${message}`);
    expect(document.activeElement).toBe(field);
    expect(screen.queryByText("Check the fields.")).toBeNull();
  });

  it("keeps the typed text on screen when the incident is resolved meanwhile", async () => {
    send.mockResolvedValue(failed(409, "incident_resolved", "This incident is resolved."));
    const { rerender } = render(form());
    type("Rolled back");
    await press("Add to timeline");
    expect(screen.getByRole("alert").textContent).toBe(UNSAVED);
    expect(router.refresh).toHaveBeenCalled();

    rerender(form(false, true));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Rolled back")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(UNSAVED);

    // Reopened: the text is back in the form, without the old refusal.
    rerender(form());
    expect(box("Note or link").value).toBe("Rolled back");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is not shown to someone who has typed nothing and may not write", () => {
    const { container } = render(form(false));
    expect(container.textContent).toBe("");
  });
});

describe("actions", () => {
  const action = (status: ActionStatus, version: number): ActionView => ({
    id: "a1",
    description: "Roll back",
    owner: { id: "u2", name: "Sam", active: true },
    status,
    createdBy: { id: "u1", name: "Mia" },
    createdAt: "2026-01-01T10:00:00.000Z",
    version,
  });
  const block = (actions: ActionView[], revision = 1) =>
    createElement(
      Announcer,
      null,
      createElement(IncidentActions, {
        incidentId: "i1",
        userId: "u1",
        actions,
        members: [{ id: "u2", name: "Sam" }],
        resolved: false,
        revision,
      }),
    );
  const status = () => screen.getByRole<HTMLSelectElement>("combobox", { name: /^Status of/ });
  const row = () => status().closest("li")!;

  it("folds done actions away under their count", () => {
    render(block([action("done", 2)]));
    expect(row().className).toContain("hidden");
    fireEvent.click(screen.getByRole("button", { name: "1 done" }));
    expect(row().className).not.toContain("hidden");
    expect(screen.getByRole("button", { name: "1 done" }).getAttribute("aria-expanded")).toBe(
      "true",
    );
  });

  it("F04-TC22 keeps a status conflict when the newer value moves the action to done", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const { current } = conflicted("done", 2) as ApiResult<unknown> & { ok: false };
        return reply(409, { error: { code: "conflict", message: "Changed.", current } });
      }),
    );
    const { rerender } = render(block([action("todo", 1)]));
    const select = status();
    await act(async () => void fireEvent.change(select, { target: { value: "in_progress" } }));
    rerender(block([action("done", 2)], 2));

    // The same drop-down, still asking, not a fresh one.
    expect(status()).toBe(select);
    const region = within(screen.getByRole("region", { name: "Actions" }));
    expect(
      region.getByText("Someone else changed this to Done. You chose In progress."),
    ).toBeTruthy();
    expect(region.getByRole("button", { name: "Use mine" })).toBeTruthy();
    // jsdom applies no styles, so this is the rule that keeps the row in sight.
    expect(row().className).toContain("has-[button,[role=alert]]:grid");
  });

  it("moves focus to the count when the user's own change folds the action away", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply(200, {})),
    );
    const { rerender } = render(block([action("todo", 1)]));
    status().focus();
    await act(async () => void fireEvent.change(status(), { target: { value: "done" } }));
    rerender(block([action("done", 2)], 2));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "1 done" }));
    expect(screen.getByText("Roll back").closest("li")!.className).toContain("hidden");
  });

  it("F04-TC22 keeps a focused action in sight when someone else marks it done", () => {
    const { rerender } = render(block([action("todo", 1)]));
    const select = status();
    act(() => select.focus());
    rerender(block([action("done", 2)], 2));

    expect(status()).toBe(select);
    expect(document.activeElement).toBe(select);
    expect(row().className).not.toContain("hidden");

    // The window losing focus blurs the drop-down, but it is still the active element.
    fireEvent.blur(select);
    expect(row().className).not.toContain("hidden");

    act(() => select.blur());
    expect(row().className).toContain("hidden");
  });
});

describe("attempted fixes", () => {
  const outcomeKey = draftKey("u1", "i1", "attempt-outcome");
  const block = (canEdit = true) =>
    createElement(
      Announcer,
      null,
      createElement(IncidentAttempts, {
        incidentId: "i1",
        userId: "u1",
        attempts: [],
        canEdit,
        resolved: !canEdit,
        revision: 1,
      }),
    );
  const outcome = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Outcome" });
  const choose = (value: string) => fireEvent.change(outcome(), { target: { value } });
  const type = () => fireEvent.change(box("What was tried"), { target: { value: "Restarted it" } });

  it("F04-TC20 keeps the chosen outcome with the text until the fix is added", async () => {
    const fetch = vi
      .fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockResolvedValue(reply(201, {}));
    vi.stubGlobal("fetch", fetch);
    const first = render(block());
    type();
    choose("did_not_work");
    // As after signing in again, or a reload.
    first.unmount();
    render(block());
    expect(outcome().value).toBe("did_not_work");

    await press("Add fix");
    expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toEqual({
      description: "Restarted it",
      outcome: "did_not_work",
    });
    expect(outcome().value).toBe("unknown");
    expect(readDraft(outcomeKey)).toBeNull();
  });

  it("does not keep the preset outcome as unsaved work", () => {
    render(block());
    choose("worked");
    choose("unknown");
    expect(readDraft(outcomeKey)).toBeNull();
  });

  it("drops the choice where there is nothing left to show it with", async () => {
    const { rerender } = render(block());
    type();
    choose("worked");
    rerender(block(false));
    // Kept while the text is still there to be read or discarded.
    expect(readDraft(outcomeKey)).toEqual({ text: "worked" });

    await press("Discard");
    await press("Discard");
    expect(readDraft(outcomeKey)).toBeNull();
  });
});

describe("timeline", () => {
  const entry = (id: string, rest: object) =>
    ({
      id,
      author: { id: "u1", name: "Mia" },
      createdAt: "2026-01-01T10:00:00.000Z",
      ...rest,
    }) as TimelineView;

  it("F04-TC15 links only http and https addresses and escapes the rest", () => {
    const text =
      "See http://example.com/a and https://example.com/b, not javascript:alert(1) " +
      "data:text/html,x ftp://example.com/c <script>alert(2)</script>";
    const { container } = render(
      createElement(Timeline, { entries: [entry("1", { type: "note", details: { text } })] }),
    );
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "http://example.com/a",
      "https://example.com/b",
    ]);
    for (const link of links) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByRole("listitem").textContent).toContain(text);
  });

  it("shows the old and new text of a change behind a disclosure", () => {
    const { container } = render(
      createElement(Timeline, {
        entries: [entry("1", { type: "impact_changed", details: { old: "", new: "Slow" } })],
      }),
    );
    expect(screen.getByText("Impact changed")).toBeTruthy();
    expect(container.querySelector("details")!.open).toBe(false);
    expect([...container.querySelectorAll("dt, dd")].map((part) => part.textContent)).toEqual([
      "Before",
      "(empty)",
      "After",
      "Slow",
    ]);
  });
});
