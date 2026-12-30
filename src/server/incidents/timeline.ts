import type { Prisma } from "@/generated/prisma/client";

export type TimelineEntryType =
  | "declared"
  | "severity_changed"
  | "lead_changed"
  | "comms_owner_changed"
  | "impact_changed"
  | "understanding_changed"
  | "attempt_added"
  | "attempt_outcome_changed"
  | "action_added"
  | "action_status_changed"
  | "note"
  | "link"
  | "status_update_posted"
  | "incident_resolved"
  | "incident_reopened"
  | "follow_up_added"
  | "follow_up_done";

/** Call inside the transaction that makes the change the entry describes. */
export async function addTimelineEntry(
  tx: Prisma.TransactionClient,
  entry: {
    incidentId: string;
    authorId: string;
    type: TimelineEntryType;
    details: Prisma.InputJsonObject;
  },
): Promise<void> {
  await tx.timelineEntry.create({ data: entry });
}
