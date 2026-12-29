// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "@/components/announcer";
import type { ApiResult } from "@/components/api-client";
import { EditableField } from "@/components/conflict/editable-field";
import { clearAllDrafts, draftKey, readDraft } from "@/components/drafts/use-draft";
import { conflicted, failed, offline, saved } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

type Send = (value: string, version: number) => Promise<ApiResult<unknown>>;
const send = vi.fn<Send>();
const key = draftKey("u1", "i1", "impact");

const field = (value: string, version: number, canEdit = true, save: Send = send) =>
  createElement(EditableField, {
    label: "Impact",
    draftKey: key,
    current: { value, version },
    canEdit,
    send: save,
  });

const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Impact" });
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => act(async () => void fireEvent.click(button(name)));
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const edit = () => press("Edit impact");
/** The button in the confirm dialog that has just opened. */
const confirmDiscard = () =>
  act(async () => {
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Discard" }));
  });
const warnsOnClose = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

beforeEach(() => void send.mockResolvedValue(saved));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  clearAllDrafts();
});

describe("editable field", () => {
  // jsdom has no layout: this holds the class that keeps a long link from widening a phone.
  it("F03-T07 lets an unbroken string wrap in the saved value and unsaved text", async () => {
    const link = `https://example.com/${"a".repeat(80)}`;
    const { rerender } = render(field(link, 3));
    expect(screen.getByText(link).className).toContain("wrap-anywhere");

    await edit();
    type(`${link}b`);
    rerender(field(link, 3, false));
    expect(screen.getByText(`${link}b`).className).toContain("wrap-anywhere");
  });

  it("F03-TC09 leaves text, focus and editor alone when the page updates", async () => {
    const { rerender } = render(field("Slow", 3));
    await edit();
    const editor = box();
    type("Slow checkout");

    rerender(field("Down", 4));

    expect(box()).toBe(editor);
    expect(box().value).toBe("Slow checkout");
    expect(document.activeElement).toBe(editor);
  });

  it("F03-TC09 does not replace the text of an editor not yet typed into", async () => {
    const { rerender } = render(field("Slow", 3));
    await edit();
    rerender(field("Down", 4));
    expect(box().value).toBe("Slow");

    type("Slow checkout");
    await press("Save");
    expect(send).toHaveBeenCalledWith("Slow checkout", 3);
  });

  it("F03-TC14 sends the version seen when editing began", async () => {
    const { rerender } = render(field("Slow", 3));
    await edit();
    type("Slow checkout");
    rerender(field("Down", 4));
    await press("Save");
    expect(send).toHaveBeenCalledWith("Slow checkout", 3);
  });

  it("F03-TC10 saves trimmed text, shows it at once and clears the draft", async () => {
    render(field("Slow", 3), { wrapper: Announcer });
    await edit();
    type("  Down for everyone  ");
    await press("Save");

    expect(send).toHaveBeenCalledWith("Down for everyone", 3);
    expect(screen.getByText("Down for everyone")).toBeTruthy();
    expect(screen.getByText("Saved")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(readDraft(key)).toBeNull();
    expect(document.activeElement).toBe(button("Edit impact"));
    expect(router.refresh).toHaveBeenCalledOnce();

    // Editing again before the page has refreshed starts from what was saved.
    await edit();
    expect(box().value).toBe("Down for everyone");
    type("Recovering");
    await press("Save");
    expect(send).toHaveBeenLastCalledWith("Recovering", 4);
  });

  it("F03-TC12 shows the newer text above and saves the edited text over it", async () => {
    send.mockResolvedValueOnce(conflicted("Theirs", 4));
    render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");

    const newer = screen.getByText("Theirs");
    expect(newer.compareDocumentPosition(box()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(box().value).toBe("Mine");
    expect(send).toHaveBeenCalledTimes(1);

    type("Mine and theirs");
    await press("Save mine");

    expect(send).toHaveBeenLastCalledWith("Mine and theirs", 4);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(readDraft(key)).toBeNull();
  });

  it("F03-TC11 shows a second conflict after Save mine, keeping the text", async () => {
    send.mockResolvedValueOnce(conflicted("Theirs", 4)).mockResolvedValue(conflicted("Newer", 5));
    render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");
    await press("Save mine");

    expect(screen.getByText("Newer")).toBeTruthy();
    expect(box().value).toBe("Mine");
    await press("Save mine");
    expect(send).toHaveBeenLastCalledWith("Mine", 5);
  });

  it("F03-TC12 still asks when the text is typed back during a conflict", async () => {
    send.mockResolvedValueOnce(conflicted("Theirs", 4));
    render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");
    type("Slow");
    // It differs from the newer value, so it is still unsaved text.
    expect(readDraft(key)?.text).toBe("Slow");
    expect(warnsOnClose()).toBe(true);
    await press("Save mine");

    expect(send).toHaveBeenLastCalledWith("Slow", 4);
  });

  it("F03-TC13 shows the newer text and clears the draft on Discard mine", async () => {
    send.mockResolvedValueOnce(conflicted("Theirs", 4));
    render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");

    await press("Discard mine");
    expect(readDraft(key)).not.toBeNull();
    await confirmDiscard();

    expect(screen.getByText("Theirs")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(readDraft(key)).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("F03-TC15 reopens after a reload with the text and its version, without taking focus", async () => {
    const first = render(field("Slow", 3));
    await edit();
    type("Mine");
    first.unmount();

    render(field("Down", 4));
    expect(box().value).toBe("Mine");
    expect(document.activeElement).toBe(document.body);

    await press("Save");
    expect(send).toHaveBeenCalledWith("Mine", 3);
    expect(readDraft(key)).toBeNull();
  });

  it("F03-TC15 keeps text typed since it was sent from a page that was left", async () => {
    let answer: (result: ApiResult<unknown>) => void = () => {};
    send.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const first = render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");
    first.unmount();

    render(field("Slow", 3));
    type("Mine, and more");
    await act(async () => answer(saved));

    expect(box().value).toBe("Mine, and more");
    expect(readDraft(key)?.text).toBe("Mine, and more");
  });

  it("F03-TC16 asks on Cancel only when the text has changed", async () => {
    render(field("Slow", 3));
    await edit();
    await press("Cancel");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.activeElement).toBe(button("Edit impact"));

    await edit();
    type("Mine");
    type("Slow");
    expect(warnsOnClose()).toBe(false);
    await press("Cancel");
    expect(screen.queryByRole("textbox")).toBeNull();

    await edit();
    type("Mine");
    expect(warnsOnClose()).toBe(true);
    await press("Cancel");
    const dialog = screen.getByRole("alertdialog");
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    });
    expect(box().value).toBe("Mine");

    await press("Cancel");
    await confirmDiscard();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(readDraft(key)).toBeNull();
    expect(warnsOnClose()).toBe(false);
  });

  it("F03-TC16 sends nothing when saved without a change", async () => {
    const { rerender } = render(field("Slow", 3));
    await edit();
    rerender(field("Down", 4));
    await press("Save");

    expect(send).not.toHaveBeenCalled();
    expect(screen.getByText("Down")).toBeTruthy();
  });

  it.each([
    ["a network failure", offline],
    ["a server error", failed(500, "internal", "Something went wrong.")],
  ])("F03-TC21 keeps the input and offers Retry after %s", async (_name, result) => {
    send.mockResolvedValueOnce(result);
    render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(box().value).toBe("Mine");
    await press("Retry");
    expect(send).toHaveBeenLastCalledWith("Mine", 3);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("F03-TC21 keeps the input and gives the role message after a 403", async () => {
    send.mockResolvedValueOnce(failed(403, "forbidden", "Your role can read but not change this."));
    const { rerender } = render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");

    expect(screen.getByRole("alert").textContent).toBe("Your role can read but not change this.");
    expect(box().value).toBe("Mine");
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();

    rerender(field("Slow", 3, false));
    expect(screen.getByText("Mine")).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("F03-TC21 focuses the field for a refused value", async () => {
    send.mockResolvedValueOnce(failed(422, "invalid", "Use at most 5000 characters."));
    render(field("Slow", 3));
    await edit();
    type("Mine");
    button("Save").focus();
    await press("Save");

    expect(document.activeElement).toBe(box());
    expect(box().getAttribute("aria-invalid")).toBe("true");
    expect(box().getAttribute("aria-describedby")).toContain("error");
  });

  it("F03-TC22 treats a retry that had already applied as saved", async () => {
    send.mockResolvedValueOnce(offline).mockResolvedValue(conflicted("Mine", 4));
    render(field("Slow", 3));
    await edit();
    type("Mine ");
    await press("Save");
    await press("Retry");

    expect(screen.queryByText(/Someone else/)).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(readDraft(key)).toBeNull();
  });

  it("F03-TC23 turns read-only with the text and Discard when the incident is resolved", async () => {
    send.mockResolvedValueOnce(failed(409, "incident_resolved", "Resolved."));
    const { rerender } = render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");

    const resolved = () => {
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(screen.queryByRole("button", { name: "Edit impact" })).toBeNull();
      expect(screen.getByRole("alert").textContent).toContain("resolved");
      expect(screen.getByText("Your unsaved text")).toBeTruthy();
      expect(screen.getByText("Mine")).toBeTruthy();
    };
    resolved();
    rerender(field("Slow", 3, false));
    resolved();

    await press("Discard");
    await confirmDiscard();
    expect(screen.queryByText("Mine")).toBeNull();
    expect(readDraft(key)).toBeNull();
  });

  it("F03-TC23 reopens the editor on a reopened incident without taking focus", async () => {
    send.mockResolvedValueOnce(failed(409, "incident_resolved", "Resolved."));
    const { rerender } = render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");
    rerender(field("Slow", 3, false));
    (document.activeElement as HTMLElement).blur();

    rerender(field("Slow", 3));

    expect(box().value).toBe("Mine");
    expect(document.activeElement).toBe(document.body);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("F03-TC23 shows a viewer their unsaved text and no edit controls", async () => {
    const first = render(field("Slow", 3));
    await edit();
    type("Mine");
    first.unmount();

    render(field("Slow", 3, false));

    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit impact" })).toBeNull();
    expect(screen.getByText("Mine")).toBeTruthy();
    expect(button("Discard")).toBeTruthy();
  });

  it("F03-TC09 cannot change or discard the text while it is being sent", async () => {
    send.mockImplementationOnce(() => new Promise(() => {}));
    render(field("Slow", 3));
    await edit();
    type("Mine");
    await press("Save");
    await press("Save");
    await press("Cancel");

    expect(box().readOnly).toBe(true);
    expect(box().value).toBe("Mine");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("F03-TC12 keeps two fields saving at once apart", async () => {
    const answers: ((result: ApiResult<unknown>) => void)[] = [];
    const slow: Send = () => new Promise((resolve) => answers.push(resolve));
    const two = (label: string, version: number) =>
      createElement(EditableField, {
        label,
        draftKey: draftKey("u1", "i1", label),
        current: { value: "", version },
        canEdit: true,
        send: slow,
      });
    render(createElement("div", null, two("Impact", 1), two("Understanding", 1)));
    const area = (name: string) => screen.getByRole<HTMLTextAreaElement>("textbox", { name });
    const saveIn = (name: string) =>
      act(async () => void fireEvent.submit(area(name).closest("form")!));

    for (const name of ["Impact", "Understanding"]) {
      await press(`Edit ${name.toLowerCase()}`);
      fireEvent.change(area(name), { target: { value: `New ${name}` } });
      await saveIn(name);
    }
    await act(async () => answers[1](conflicted("Theirs", 2)));
    await act(async () => answers[0](saved));

    expect(screen.queryByRole("textbox", { name: "Impact" })).toBeNull();
    expect(screen.getByText("New Impact")).toBeTruthy();
    expect(area("Understanding").value).toBe("New Understanding");
    expect(readDraft(draftKey("u1", "i1", "Understanding"))?.text).toBe("New Understanding");
  });
});
