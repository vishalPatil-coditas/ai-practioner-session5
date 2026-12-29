import type { Prisma } from "@/generated/prisma/client";

export type TimelineEntryType =
  "declared" | "severity_changed" | "lead_changed" | "comms_owner_changed";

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
