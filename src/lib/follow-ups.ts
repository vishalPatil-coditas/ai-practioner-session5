/** Follow-ups as shown to signed-in users. Shared by the API, the export and the screens. */
import type { Person } from "./incidents";

export type FollowUpState = "open" | "overdue" | "done";

export const FOLLOW_UP_STATE_LABELS: Record<FollowUpState, string> = {
  open: "Open",
  overdue: "Overdue",
  done: "Done",
};

export type FollowUpView = {
  id: string;
  description: string;
  owner: Person;
  /** `YYYY-MM-DD`, a calendar day in the team time zone. */
  dueDate: string;
  completedAt: string | null;
  state: FollowUpState;
  version: number;
};

export type FollowUpItem = FollowUpView & {
  incident: { id: string; title: string; isPractice: boolean };
};

/** Of the follow-ups past due, how many were done by their due date. */
export type OnTimeShare = {
  onTime: number;
  pastDue: number;
  /** Null when nothing is past due. */
  percent: number | null;
};

/** Open ones first by due date, then done ones, newest first. */
export type FollowUpList = { today: string; items: FollowUpItem[]; onTime: OnTimeShare };

export function onTimeLine({ onTime, pastDue, percent }: OnTimeShare): string {
  return percent === null
    ? "No follow-ups past due yet"
    : `${percent}% closed by their due date (${onTime} of ${pastDue} past due, practice excluded)`;
}
