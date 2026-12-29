import { describe, expect, it } from "vitest";
import { describeEntry } from "@/components/timeline/describe-entry";

describe("describeEntry", () => {
  it("F05-TC01 words the status update entry", () => {
    expect(
      describeEntry({
        id: "entry",
        author: { id: "a", name: "A" },
        createdAt: "2026-01-01T10:00:00.000Z",
        type: "status_update_posted",
        details: { updateId: "update" },
      }),
    ).toBe("Status update posted");
  });
});
