import { describe, expect, it } from "vitest";
import { describeEntry } from "@/components/timeline/describe-entry";
import type { TimelineView } from "@/lib/incidents";

const A = { id: "a", name: "A" };
const common = { id: "entry", author: A, createdAt: "2026-01-01T10:00:00.000Z" };

describe("describeEntry for the current picture", () => {
  it("words each entry type (REQ-19)", () => {
    const action = { actionId: "x", description: "Roll back" };
    const attempt = { attemptId: "y", description: "Restart" };
    const cases: [TimelineView, string][] = [
      [{ ...common, type: "impact_changed", details: { old: "", new: "x" } }, "Impact changed"],
      [
        { ...common, type: "understanding_changed", details: { old: "x", new: "" } },
        "Current understanding changed",
      ],
      [
        { ...common, type: "attempt_added", details: { ...attempt, outcome: "unknown" } },
        "Attempted fix added: Restart",
      ],
      [
        {
          ...common,
          type: "attempt_outcome_changed",
          details: { ...attempt, old: "unknown", new: "did_not_work" },
        },
        "Outcome of Restart: Unknown to Did not work",
      ],
      [
        { ...common, type: "action_added", details: { ...action, owner: A } },
        "Action added: Roll back (A)",
      ],
      [
        {
          ...common,
          type: "action_status_changed",
          details: { ...action, old: "todo", new: "in_progress" },
        },
        "Roll back: To do to In progress",
      ],
      [{ ...common, type: "note", details: { text: "Paged the team" } }, "Paged the team"],
      [
        { ...common, type: "link", details: { text: "https://example.com" } },
        "https://example.com",
      ],
    ];
    for (const [entry, text] of cases) expect(describeEntry(entry)).toBe(text);
  });
});
