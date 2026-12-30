import { describe, expect, it } from "vitest";
import { describeEntry } from "@/components/timeline/describe-entry";
import type { TimelineView } from "@/lib/incidents";

const A = { id: "a", name: "A" };
const B = { id: "b", name: "B" };
const common = { id: "entry", author: A, createdAt: "2026-01-01T10:00:00.000Z" };

describe("describeEntry", () => {
  it("F02-TC15 words each entry type", () => {
    const cases: [TimelineView, string][] = [
      [
        { ...common, type: "declared", details: { severity: "SEV1", lead: A, isPractice: false } },
        "Incident declared as SEV1",
      ],
      [
        { ...common, type: "severity_changed", details: { from: "SEV3", to: "SEV1" } },
        "Severity changed from SEV3 to SEV1",
      ],
      [
        { ...common, type: "lead_changed", details: { from: A, to: B } },
        "Lead changed from A to B",
      ],
      [
        { ...common, type: "comms_owner_changed", details: { from: null, to: B } },
        "Communications owner changed from unfilled to B",
      ],
      [
        { ...common, type: "comms_owner_changed", details: { from: B, to: null } },
        "Communications owner changed from B to unfilled",
      ],
    ];
    for (const [entry, text] of cases) expect(describeEntry(entry)).toBe(text);
  });
});
