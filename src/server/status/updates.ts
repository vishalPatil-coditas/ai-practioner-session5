import type { Prisma } from "@/generated/prisma/client";
import type { StatusUpdateView } from "@/lib/status";
import { getDb } from "@/server/db";

const viewSelect = {
  id: true,
  body: true,
  author: { select: { id: true, name: true } },
  createdAt: true,
} satisfies Prisma.StatusUpdateSelect;

function toView(row: Prisma.StatusUpdateGetPayload<{ select: typeof viewSelect }>) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

export async function getStatusUpdate(id: string): Promise<StatusUpdateView> {
  return toView(
    await getDb().statusUpdate.findUniqueOrThrow({ where: { id }, select: viewSelect }),
  );
}

/** Newest first. */
export async function listStatusUpdates(incidentId: string): Promise<StatusUpdateView[]> {
  const rows = await getDb().statusUpdate.findMany({
    where: { incidentId },
    select: viewSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return rows.map(toView);
}

/**
 * The newest update of each of these incidents that has one, by incident ID. Written in SQL
 * because Prisma would load every update and drop all but one in memory.
 */
export async function latestUpdates(
  incidentIds: string[],
): Promise<Map<string, { body: string; createdAt: Date }>> {
  const rows = await getDb().$queryRaw<{ incidentId: string; body: string; createdAt: Date }[]>`
    SELECT DISTINCT ON ("incidentId") "incidentId", body, "createdAt"
    FROM "StatusUpdate"
    WHERE "incidentId" = ANY(${incidentIds})
    ORDER BY "incidentId", "createdAt" DESC, id DESC`;
  return new Map(rows.map(({ incidentId, ...update }) => [incidentId, update]));
}
