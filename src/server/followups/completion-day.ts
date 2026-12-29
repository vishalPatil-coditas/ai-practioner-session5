import type { FollowUpView } from "@/lib/follow-ups";
import { getEnv } from "@/server/env";
import { dateInZone } from "./dates";

export type ShownFollowUp<T extends FollowUpView = FollowUpView> = T & {
  /** `YYYY-MM-DD` in the team time zone, the day the export gives. Null until done. */
  completedOn: string | null;
};

export function withCompletionDay<T extends FollowUpView>(followUps: T[]): ShownFollowUp<T>[] {
  const { TEAM_TIME_ZONE } = getEnv();
  return followUps.map((followUp) => ({
    ...followUp,
    completedOn: followUp.completedAt && dateInZone(new Date(followUp.completedAt), TEAM_TIME_ZONE),
  }));
}
