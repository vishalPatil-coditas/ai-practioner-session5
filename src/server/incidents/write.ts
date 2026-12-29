import type { Incident, Prisma } from "@/generated/prisma/client";
import { assertRole } from "@/server/auth/roles";
import type { CurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { conflict, incidentResolved, notFound } from "@/server/http/errors";
import { addTimelineEntry, type TimelineEntryType } from "./timeline";

export type IncidentWrite = {
  tx: Prisma.TransactionClient;
  /** The locked row as it was before the change. */
  incident: Incident;
  actor: CurrentUser;
  addEntry(type: TimelineEntryType, details: Prisma.InputJsonObject): Promise<void>;
  /** Leaves the revision as it is. */
  noChange(): void;
};

/**
 * The only way to change an incident or anything under it. Runs the change in one transaction
 * with the incident row locked, so version checks cannot race, then raises the revision.
 */
export async function writeIncident<T>(
  options: { actor: CurrentUser; incidentId: string; requireOpen?: boolean },
  change: (write: IncidentWrite) => Promise<T>,
): Promise<T> {
  const { actor, incidentId, requireOpen = true } = options;
  assertRole(actor, "member");

  return getDb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Incident" WHERE id = ${incidentId} FOR UPDATE`;
    const incident = await tx.incident.findUnique({ where: { id: incidentId } });
    if (!incident) throw notFound();
    if (requireOpen && incident.status !== "open") throw incidentResolved();

    let changed = true;
    const result = await change({
      tx,
      incident,
      actor,
      addEntry: (type, details) =>
        addTimelineEntry(tx, { incidentId, authorId: actor.id, type, details }),
      noChange: () => {
        changed = false;
      },
    });
    if (changed) {
      await tx.incident.update({ where: { id: incidentId }, data: { revision: { increment: 1 } } });
    }
    return result;
  });
}

/**
 * A deactivation changes what incident pages show: the person's name on the incidents they hold
 * or have an action or follow-up on, and who can be chosen on the open ones. Raising those
 * revisions makes them refresh.
 */
export async function touchIncidentsForDeactivation(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.incident.updateMany({
    where: {
      OR: [
        { status: "open" },
        { leadId: userId },
        { commsOwnerId: userId },
        { actions: { some: { ownerId: userId } } },
        { postmortem: { followUps: { some: { ownerId: userId } } } },
      ],
    },
    data: { revision: { increment: 1 } },
  });
}

/** Refuses a save made from an out-of-date copy of one field. */
export function assertVersion(sent: number, current: { value: unknown; version: number }): void {
  if (sent !== current.version) throw conflict(current);
}
