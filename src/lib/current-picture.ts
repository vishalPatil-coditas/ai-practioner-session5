/** Attempted fixes and actions as shown to signed-in users. Shared by the API and the screens. */
import type { Person, PersonRef } from "./incidents";

export type AttemptOutcome = "worked" | "did_not_work" | "unknown";
export type ActionStatus = "todo" | "in_progress" | "done";

export const OUTCOME_LABELS: Record<AttemptOutcome, string> = {
  worked: "Worked",
  did_not_work: "Did not work",
  unknown: "Unknown",
};

export const STATUS_LABELS: Record<ActionStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export type AttemptView = {
  id: string;
  description: string;
  outcome: AttemptOutcome;
  author: PersonRef;
  createdAt: string;
  version: number;
};

export type ActionView = {
  id: string;
  description: string;
  owner: Person;
  status: ActionStatus;
  createdBy: PersonRef;
  createdAt: string;
  version: number;
};
