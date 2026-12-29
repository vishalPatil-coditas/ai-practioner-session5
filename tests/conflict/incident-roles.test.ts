// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IncidentRoles } from "@/components/incident/roles";
import type { IncidentView } from "@/lib/incidents";
import { reply } from "../helpers/browser";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const fetchMock = vi.fn<typeof fetch>();
const RESOLVED = "This incident is resolved. Reopen it to make changes.";

const incident: IncidentView = {
  id: "i1",
  title: "Checkout is failing",
  severity: "SEV3",
  status: "open",
  isPractice: false,
  lead: { id: "a", name: "Asha", active: true },
  commsOwner: null,
  declaredAt: "2027-01-05T09:00:00.000Z",
  resolvedAt: null,
  majorSince: null,
  revision: 1,
  severityVersion: 3,
  leadVersion: 1,
  commsOwnerVersion: 1,
  impact: "",
  understanding: "",
  impactVersion: 1,
  understandingVersion: 1,
};
const members = [
  { id: "a", name: "Asha" },
  { id: "b", name: "Ben" },
];

const roles = (change: Partial<IncidentView> = {}) => {
  const shown = { ...incident, ...change };
  return createElement(IncidentRoles, {
    incident: shown,
    members: shown.status === "open" ? members : null,
  });
};

const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const chooseLead = () =>
  act(async () => void fireEvent.change(screen.getByLabelText("Lead"), { target: { value: "b" } }));
const chooseSeverity = async () => {
  await press("Change severity");
  fireEvent.change(screen.getByLabelText("New severity"), { target: { value: "SEV1" } });
  await press("Confirm");
};
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));

beforeEach(() => vi.stubGlobal("fetch", fetchMock));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("incident roles", () => {
  it.each([
    ["the lead", chooseLead],
    ["the severity", chooseSeverity],
  ])(
    "F03-TC23 still says why %s was not saved once the controls have gone",
    async (_name, choose) => {
      fetchMock.mockResolvedValue(
        reply(409, { error: { code: "incident_resolved", message: RESOLVED } }),
      );
      const { rerender } = render(roles());

      await choose();
      rerender(roles({ status: "resolved" }));

      expect(screen.queryByRole("combobox")).toBeNull();
      expect(screen.getByText(RESOLVED)).toBeTruthy();
    },
  );

  it("F03-TC09 keeps an open severity dialog when the incident is resolved meanwhile", async () => {
    fetchMock.mockResolvedValue(
      reply(409, { error: { code: "incident_resolved", message: RESOLVED } }),
    );
    const { rerender } = render(roles());
    await press("Change severity");
    fireEvent.change(screen.getByLabelText("New severity"), { target: { value: "SEV1" } });

    rerender(roles({ status: "resolved", revision: 2 }));
    expect(screen.getByLabelText<HTMLSelectElement>("New severity").value).toBe("SEV1");

    await press("Confirm");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Change severity" })).toBeNull();
    expect(screen.getByText(RESOLVED)).toBeTruthy();
  });

  it("F03-TC09 takes a cancelled dialog's button away once resolved", async () => {
    const { rerender } = render(roles());
    await press("Change severity");
    rerender(roles({ status: "resolved", revision: 2 }));

    await press("Cancel");

    expect(screen.queryByRole("button", { name: "Change severity" })).toBeNull();
    expect(screen.queryByText(RESOLVED)).toBeNull();
  });

  it.each([
    ["the lead", chooseLead],
    ["the severity", chooseSeverity],
  ])(
    "F03-TC23 offers %s again when the incident was reopened before the page showed it",
    async (_name, choose) => {
      fetchMock.mockResolvedValue(
        reply(409, { error: { code: "incident_resolved", message: RESOLVED } }),
      );
      const { rerender } = render(roles());
      await choose();
      expect(screen.getByText(RESOLVED)).toBeTruthy();

      // Resolved and reopened since: still open here, two revisions on.
      rerender(roles({ revision: 3 }));

      expect(screen.queryByText(RESOLVED)).toBeNull();
      expect(screen.getByLabelText("Lead")).toBeTruthy();
    },
  );

  it("F03-TC21 resends a failed severity change with the version it was made on", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    fetchMock.mockResolvedValue(reply(200, {}));
    const { rerender } = render(roles());

    await chooseSeverity();
    expect(screen.getByRole("alert").textContent).toContain("Could not save SEV1.");
    rerender(roles({ severityVersion: 4 }));
    await press("Retry");

    expect(sent()).toEqual([
      { severity: "SEV1", version: 3 },
      { severity: "SEV1", version: 3 },
    ]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement?.textContent).toBe("Change severity");
  });
});
