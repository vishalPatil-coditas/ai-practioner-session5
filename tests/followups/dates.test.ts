import { describe, expect, it } from "vitest";
import { onTimeLine } from "@/lib/follow-ups";
import { dateInZone, followUpState, onTimeShare, previousDay } from "@/server/followups/dates";

const open = (dueDate: string) => ({ dueDate, completedAt: null });

describe("follow-up states", () => {
  // The team's 10 June begins and ends at these instants.
  it.each([
    {
      zone: "Asia/Kolkata",
      first: "2027-06-09T18:30:00Z",
      last: "2027-06-10T18:29:00Z",
    },
    {
      zone: "America/Los_Angeles",
      first: "2027-06-10T07:00:00Z",
      last: "2027-06-11T06:59:00Z",
    },
  ])("F08-TC09 counts days in $zone while the day in UTC differs", ({ zone, first, last }) => {
    for (const instant of [first, last]) {
      const today = dateInZone(new Date(instant), zone);
      expect(today).toBe("2027-06-10");
      expect(followUpState(open("2027-06-09"), today)).toBe("overdue");
      expect(followUpState(open("2027-06-10"), today)).toBe("open");
      expect(followUpState(open("2027-06-11"), today)).toBe("open");
    }
    const before = new Date(Date.parse(first) - 60_000);
    expect(dateInZone(before, zone)).toBe("2027-06-09");
    expect(dateInZone(new Date(Date.parse(last) + 60_000), zone)).toBe("2027-06-11");
  });

  it.each([
    // Clocks go forward on 14 March 2027, a day of 23 hours, and back on 7 November, one of 25.
    ["2027-03-14T04:59:00Z", "2027-03-13"],
    ["2027-03-14T05:00:00Z", "2027-03-14"],
    ["2027-03-15T03:59:00Z", "2027-03-14"],
    ["2027-03-15T04:00:00Z", "2027-03-15"],
    ["2027-11-07T04:00:00Z", "2027-11-07"],
    ["2027-11-08T04:59:00Z", "2027-11-07"],
    ["2027-11-08T05:00:00Z", "2027-11-08"],
  ])("F08-TC09 keeps the right day across a DST change at %s", (instant, day) => {
    const today = dateInZone(new Date(instant), "America/New_York");

    expect(today).toBe(day);
    expect(followUpState(open(previousDay(day)), today)).toBe("overdue");
    expect(followUpState(open(day), today)).toBe("open");
  });

  it("F08-TC09 steps back one calendar day over months, years and leap days", () => {
    expect(
      ["2027-03-15", "2027-03-01", "2028-03-01", "2027-01-01", "2027-11-08"].map(previousDay),
    ).toEqual(["2027-03-14", "2027-02-28", "2028-02-29", "2026-12-31", "2027-11-07"]);
  });

  it("F08-TC09 never calls a done follow-up overdue", () => {
    const done = { dueDate: "2027-06-01", completedAt: new Date("2027-06-20T00:00:00Z") };

    expect(followUpState(done, "2027-06-30")).toBe("done");
  });
});

describe("the on-time share", () => {
  const today = "2027-06-10";
  const followUp = (dueDate: string, completed: string | null = null, isPractice = false) => ({
    dueDate,
    completedAt: completed === null ? null : new Date(completed),
    isPractice,
  });
  const share = (...followUps: ReturnType<typeof followUp>[]) =>
    onTimeShare(followUps, today, "Asia/Kolkata");

  it("F08-TC10 counts only past-due follow-ups of real incidents", () => {
    const result = share(
      followUp("2027-06-05", "2027-06-02T10:00:00Z"),
      // 23:59 on the due date for the team, then 00:00 the day after. Both are the 5th in UTC.
      followUp("2027-06-05", "2027-06-05T18:29:00Z"),
      followUp("2027-06-05", "2027-06-05T18:30:00Z"),
      followUp("2027-06-09"),
      followUp(today),
      followUp(today, "2027-06-09T10:00:00Z"),
      followUp("2027-06-11", "2027-06-09T10:00:00Z"),
      followUp("2027-06-01", "2027-06-01T10:00:00Z", true),
      followUp("2027-06-01", null, true),
    );

    expect(result).toEqual({ onTime: 2, pastDue: 4, percent: 50 });
    expect(onTimeLine(result)).toBe(
      "50% closed by their due date (2 of 4 past due, practice excluded)",
    );
  });

  it("F08-TC11 has no percentage when nothing is past due", () => {
    for (const result of [share(), share(followUp(today), followUp("2027-06-01", null, true))]) {
      expect(result).toEqual({ onTime: 0, pastDue: 0, percent: null });
      expect(onTimeLine(result)).toBe("No follow-ups past due yet");
    }
  });

  it("F08-TC11 rounds to the nearest whole number", () => {
    const done = followUp("2027-06-05", "2027-06-04T10:00:00Z");

    expect(share(done, done, followUp("2027-06-05")).percent).toBe(67);
    expect(share(done, followUp("2027-06-05"), followUp("2027-06-05")).percent).toBe(33);
  });
});
