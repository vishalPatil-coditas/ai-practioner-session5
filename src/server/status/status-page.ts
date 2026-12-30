import type { Prisma } from "@/generated/prisma/client";
import type { StatusPage, StatusPageIncident } from "@/lib/status";
import { getDb } from "@/server/db";
import { latestUpdates } from "./updates";

const RECENTLY_RESOLVED_MS = 7 * 24 * 60 * 60 * 1000;

const incidentSelect = {
  id: true,
  title: true,
  severity: true,
  status: true,
  isPractice: true,
  resolvedAt: true,
} satisfies Prisma.IncidentSelect;

/** Open incidents, SEV1 first, and those resolved in the last 7 days. */
export async function getStatusPage(now = new Date()): Promise<StatusPage> {
  const db = getDb();
  const [open, resolved] = await Promise.all([
    db.incident.findMany({
      where: { status: "open" },
      select: incidentSelect,
      // The enum is declared SEV1 first, so ascending is most severe first.
      orderBy: [{ severity: "asc" }, { declaredAt: "desc" }, { id: "desc" }],
    }),
    db.incident.findMany({
      where: {
        status: "resolved",
        resolvedAt: { gte: new Date(now.getTime() - RECENTLY_RESOLVED_MS) },
      },
      select: incidentSelect,
      orderBy: [{ resolvedAt: "desc" }, { id: "desc" }],
    }),
  ]);
  const latest = await latestUpdates([...open, ...resolved].map((incident) => incident.id));

  const toItem = (incident: (typeof open)[number]): StatusPageIncident => {
    const update = latest.get(incident.id);
    return {
      ...incident,
      resolvedAt: incident.resolvedAt?.toISOString() ?? null,
      latestUpdate: update
        ? { body: update.body, createdAt: update.createdAt.toISOString() }
        : null,
    };
  };
  return { open: open.map(toItem), resolved: resolved.map(toItem) };
}
