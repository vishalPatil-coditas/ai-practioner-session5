/**
 * Due dates are calendar days, held as `YYYY-MM-DD` text, which compares in date order. Only
 * turning an instant into a day depends on a time zone.
 */
import type { FollowUpState, OnTimeShare } from "@/lib/follow-ups";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day it is in `timeZone` at `instant`. */
export function dateInZone(instant: Date, timeZone: string): string {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    format.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** How a day is passed to and read from a `date` column: midnight UTC. */
export const toDbDate = (date: string) => new Date(`${date}T00:00:00Z`);
export const fromDbDate = (value: Date) => value.toISOString().slice(0, 10);

/** Counted on the calendar, so a day of 23 or 25 hours makes no difference. */
export function previousDay(date: string): string {
  return fromDbDate(new Date(toDbDate(date).getTime() - DAY_MS));
}

type Dated = { dueDate: string; completedAt: Date | null };

export function followUpState({ dueDate, completedAt }: Dated, today: string): FollowUpState {
  if (completedAt) return "done";
  return dueDate < today ? "overdue" : "open";
}

/** Practice incidents and follow-ups not yet past due are left out, done or not. */
export function onTimeShare(
  followUps: (Dated & { isPractice: boolean })[],
  today: string,
  timeZone: string,
): OnTimeShare {
  const pastDue = followUps.filter(({ isPractice, dueDate }) => !isPractice && dueDate < today);
  const onTime = pastDue.filter(
    ({ dueDate, completedAt }) => completedAt && dateInZone(completedAt, timeZone) <= dueDate,
  );
  return {
    onTime: onTime.length,
    pastDue: pastDue.length,
    percent: pastDue.length ? Math.round((onTime.length / pastDue.length) * 100) : null,
  };
}
