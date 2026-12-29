import { describe, expect, it } from "vitest";
import { isMajor, majorSinceFor } from "@/server/incidents/major";

const EARLIER = new Date("2026-01-01T10:00:00Z");
const NOW = new Date("2026-01-01T11:00:00Z");

describe("majorSince", () => {
  it("F02-TC10 is set on becoming major, kept while major and cleared at SEV3", () => {
    expect(majorSinceFor("SEV1", null, NOW)).toBe(NOW); // SEV3 to SEV1
    expect(majorSinceFor("SEV2", EARLIER, NOW)).toBe(EARLIER); // SEV1 to SEV2
    expect(majorSinceFor("SEV3", EARLIER, NOW)).toBeNull(); // SEV2 to SEV3
    expect(majorSinceFor("SEV2", null, NOW)).toBe(NOW); // reopened as major
    expect(["SEV1", "SEV2", "SEV3"].map((s) => isMajor(s as "SEV1"))).toEqual([true, true, false]);
  });
});
