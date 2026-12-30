import { describe, expect, it } from "vitest";
import { overdueSince } from "@/server/status/overdue";

const now = new Date("2026-03-01T12:00:00.000Z");
const ago = (minutes: number, seconds = 0) =>
  new Date(now.getTime() - (minutes * 60 + seconds) * 1000);

const major = (severity: "SEV1" | "SEV2", majorSince: Date) => ({
  status: "open" as const,
  severity,
  majorSince,
});

describe("overdueSince", () => {
  it("F05-TC11 is due 30 minutes after the incident became major", () => {
    for (const severity of ["SEV1", "SEV2"] as const) {
      expect(overdueSince(major(severity, ago(29, 59)), null, now)).toBeNull();
      expect(overdueSince(major(severity, ago(30)), null, now)).toEqual(now);
    }
  });

  it("F05-TC12 counts from the later of the last update and becoming major", () => {
    const updatedLater = major("SEV1", ago(90));
    expect(overdueSince(updatedLater, ago(29), now)).toBeNull();
    expect(overdueSince(updatedLater, ago(31), now)).toEqual(ago(1));

    // An update posted at SEV3, before the incident became major.
    expect(overdueSince(major("SEV2", ago(29)), ago(90), now)).toBeNull();
    expect(overdueSince(major("SEV2", ago(31)), ago(90), now)).toEqual(ago(1));
  });

  it("F05-TC13 is never due for SEV3 or a resolved incident", () => {
    expect(
      overdueSince({ status: "open", severity: "SEV3", majorSince: ago(600) }, null, now),
    ).toBeNull();
    expect(
      overdueSince({ status: "resolved", severity: "SEV1", majorSince: ago(600) }, null, now),
    ).toBeNull();
  });
});
