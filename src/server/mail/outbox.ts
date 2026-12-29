import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db";

export type EmailKind = "status_update" | "follow_up_reminder";

export type QueuedEmail = {
  kind: EmailKind;
  /** One email is ever stored per key. */
  dedupeKey: string;
  userId: string;
  incidentId: string;
  subject: string;
  body: string;
};

/** Neither sent nor given up. */
export const unsentWhere = {
  sentAt: null,
  cancelledAt: null,
} satisfies Prisma.EmailDeliveryWhereInput;

/** Adds emails to the outbox, skipping keys already there, and returns the IDs added. */
export async function queueEmails(
  db: Prisma.TransactionClient,
  emails: QueuedEmail[],
): Promise<string[]> {
  const added = await db.emailDelivery.createManyAndReturn({
    data: emails,
    skipDuplicates: true,
    select: { id: true },
  });
  return added.map(({ id }) => id);
}

/** Zero when nothing is waiting. */
export async function oldestUnsentAgeSeconds(): Promise<number> {
  const oldest = await getDb().emailDelivery.findFirst({
    where: unsentWhere,
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  return oldest ? Math.floor((Date.now() - oldest.createdAt.getTime()) / 1000) : 0;
}
