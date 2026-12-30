import { describe, expect, it } from "vitest";
import { durationSeconds, formatSpan } from "@/lib/duration";

const declared = "2026-03-01T10:00:00.000Z";

describe("postmortem duration", () => {
  it.each([
    ["after seconds", "2026-03-01T10:00:42.900Z", 42, "under 1 min"],
    ["after hours", "2026-03-01T13:05:00.000Z", 11_100, "3 h 5 min"],
    ["after more than a day", "2026-03-03T13:00:00.000Z", 183_600, "2 d 3 h"],
  ])("F07-TC15 runs from declaration to a resolution %s", (_when, resolvedAt, seconds, shown) => {
    expect(durationSeconds(declared, resolvedAt)).toBe(seconds);
    expect(formatSpan(seconds * 1000)).toBe(shown);
  });

  it("F07-TC15 is null while the incident is open, also once reopened", () => {
    expect(durationSeconds(declared, null)).toBeNull();
  });
});
