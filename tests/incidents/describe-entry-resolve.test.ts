import { describe, expect, it } from "vitest";
import { describeEntry } from "@/components/timeline/describe-entry";
import type { TimelineView } from "@/lib/incidents";

const common = {
  id: "entry",
  author: { id: "a", name: "A" },
  createdAt: "2026-01-01T10:00:00.000Z",
};

describe("describeEntry for resolve and reopen", () => {
  it("F07-TC03 words both entry types", () => {
    const cases: [TimelineView, string][] = [
      [{ ...common, type: "incident_resolved", details: {} }, "Incident resolved"],
      [{ ...common, type: "incident_reopened", details: {} }, "Incident reopened"],
    ];
    for (const [entry, text] of cases) expect(describeEntry(entry)).toBe(text);
  });
});
