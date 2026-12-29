// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "@/components/announcer";
import type { ApiResult } from "@/components/api-client";
import { VersionedSelect } from "@/components/conflict/versioned-select";
import { conflicted, failed, offline, saved } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

type Send = (value: string | null, version: number) => Promise<ApiResult<unknown>>;
const send = vi.fn<Send>();

const options = [
  { value: null, label: "Unfilled" },
  { value: "a", label: "Asha" },
  { value: "b", label: "Ben" },
  { value: "c", label: "Chen" },
];

const select = (value: string | null, version: number, label = "Lead", save: Send = send) =>
  createElement(VersionedSelect<string | null>, {
    label,
    options,
    current: { value, version },
    send: save,
  });

const field = (label = "Lead") => screen.getByLabelText<HTMLSelectElement>(label);
const shown = (label?: string) => field(label).selectedOptions[0].textContent;
const choose = (value: string, label?: string) =>
  act(async () => {
    fireEvent.focus(field(label));
    fireEvent.change(field(label), { target: { value } });
  });
const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));

beforeEach(() => void send.mockResolvedValue(saved));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("versioned select", () => {
  it("F03-TC10 shows both values on a conflict and resends on Use mine", async () => {
    send.mockResolvedValueOnce(conflicted("b", 4));
    render(select("a", 3), { wrapper: Announcer });

    await choose("c");
    expect(screen.getByText("Someone else changed this to Ben. You chose Chen.")).toBeTruthy();
    expect(shown()).toBe("Ben");
    expect(send).toHaveBeenCalledTimes(1);

    await press("Use mine");
    expect(send).toHaveBeenLastCalledWith("c", 4);
    expect(screen.queryByText(/Someone else/)).toBeNull();
    expect(screen.getByText("Saved")).toBeTruthy();
    expect(shown()).toBe("Chen");
    expect(document.activeElement).toBe(field());
    expect(router.refresh).toHaveBeenCalledTimes(2);
  });

  it("F03-TC11 keeps theirs without sending, and saves over it only from then on", async () => {
    send.mockResolvedValueOnce(conflicted("b", 4));
    render(select("a", 3));

    await choose("c");
    await press("Keep theirs");

    expect(send).toHaveBeenCalledTimes(1);
    expect(shown()).toBe("Ben");
    await choose("a");
    expect(send).toHaveBeenLastCalledWith("a", 4);
  });

  it("F03-TC11 shows the choice again after a second conflict", async () => {
    send.mockResolvedValueOnce(conflicted("b", 4)).mockResolvedValueOnce(conflicted("a", 5));
    render(select("a", 3));

    await choose("c");
    await press("Use mine");

    expect(screen.getByText("Someone else changed this to Asha. You chose Chen.")).toBeTruthy();
  });

  it("F03-TC14 sends the version seen when the user began choosing", async () => {
    const { rerender } = render(select("a", 3));
    fireEvent.focus(field());
    rerender(select("b", 4));
    await act(async () => void fireEvent.change(field(), { target: { value: "c" } }));
    expect(send).toHaveBeenCalledWith("c", 3);
  });

  it("F03-TC14 keeps the saved version for a later choice made without a new focus", async () => {
    const { rerender } = render(select("a", 3));
    await choose("c");
    rerender(select("b", 5));
    await act(async () => void fireEvent.change(field(), { target: { value: "a" } }));
    expect(send).toHaveBeenLastCalledWith("a", 4);
  });

  it.each(["Enter", " ", "ArrowDown"])(
    "F03-TC14 counts what is on screen as seen when %j opens a focused drop-down",
    async (key) => {
      const { rerender } = render(select("a", 3));
      fireEvent.focus(field());
      rerender(select("b", 4));
      fireEvent.keyDown(field(), { key });
      rerender(select("c", 5));
      await act(async () => void fireEvent.change(field(), { target: { value: "a" } }));
      expect(send).toHaveBeenCalledWith("a", 4);
    },
  );

  it("F03-TC14 clears an unfilled choice with null", async () => {
    render(select("a", 3));
    await choose("");
    expect(send).toHaveBeenCalledWith(null, 3);
    expect(shown()).toBe("Unfilled");
  });

  it("F03-TC21 offers Retry after a network failure", async () => {
    send.mockResolvedValueOnce(offline);
    render(select("a", 3));

    await choose("c");
    expect(screen.getByRole("alert").textContent).toContain("Could not save Chen.");
    await press("Retry");

    expect(send).toHaveBeenLastCalledWith("c", 3);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(shown()).toBe("Chen");
  });

  it("F03-TC21 gives the role message, without Retry, for a 403", async () => {
    send.mockResolvedValueOnce(failed(403, "forbidden", "Your role can read but not change this."));
    render(select("a", 3));

    await choose("c");

    expect(screen.getByRole("alert").textContent).toContain(
      "Your role can read but not change this.",
    );
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("F03-TC23 shows the value as text once the incident is resolved", async () => {
    send.mockResolvedValueOnce(failed(409, "incident_resolved", "Resolved."));
    render(select("a", 3));

    await choose("c");

    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText("This incident is resolved. Reopen it to make changes.")).toBeTruthy();
    expect(screen.getByText("Asha", { exact: false })).toBeTruthy();
  });

  it("F03-TC10 keeps two drop-downs saving at once apart", async () => {
    const answers: ((result: ApiResult<unknown>) => void)[] = [];
    const slow = vi.fn<Send>(() => new Promise((resolve) => answers.push(resolve)));
    render(createElement("div", null, select("a", 3, "Lead", slow), select("b", 7, "Owner", slow)));

    await choose("c", "Lead");
    await choose("a", "Owner");
    // A change while saving is ignored, and the chosen value stays.
    await choose("b", "Lead");
    expect(shown("Lead")).toBe("Chen");
    expect(shown("Owner")).toBe("Asha");

    await act(async () => answers[1](conflicted("c", 8)));
    await act(async () => answers[0](saved));

    expect(slow.mock.calls).toEqual([
      ["c", 3],
      ["a", 7],
    ]);
    expect(shown("Lead")).toBe("Chen");
    expect(screen.getByText("Someone else changed this to Chen. You chose Asha.")).toBeTruthy();
  });

  it("F03-TC10 does not show another option for a value that is not listed", () => {
    render(select("gone", 3));
    expect(shown()).toBe("another value");
  });
});
