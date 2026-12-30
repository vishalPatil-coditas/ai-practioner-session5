import type { Prisma } from "@/generated/prisma/client";
import type { IncidentSummary, IncidentView, Person, TimelineView } from "@/lib/incidents";
import { getDb } from "@/server/db";

const personSelect = { id: true, name: true, banned: true } satisfies Prisma.UserSelect;
const includePeople = {
  lead: { select: personSelect },
  commsOwner: { select: personSelect },
} satisfies Prisma.IncidentInclude;

type IncidentRow = Prisma.IncidentGetPayload<{ include: typeof includePeople }>;

function toPerson({ id, name, banned }: IncidentRow["lead"]): Person {
  return { id, name, active: !banned };
}

function toSummary(row: IncidentRow): IncidentSummary {
  const { id, title, severity, status, isPractice, declaredAt, resolvedAt } = row;
  return {
    id,
    title,
    severity,
    status,
    isPractice,
    lead: toPerson(row.lead),
    declaredAt: declaredAt.toISOString(),
    resolvedAt: resolvedAt?.toISOString() ?? null,
  };
}

function toView(row: IncidentRow): IncidentView {
  const { revision, severityVersion, leadVersion, commsOwnerVersion } = row;
  return {
    ...toSummary(row),
    commsOwner: row.commsOwner && toPerson(row.commsOwner),
    majorSince: row.majorSince?.toISOString() ?? null,
    revision,
    severityVersion,
    leadVersion,
    commsOwnerVersion,
  };
}

export async function findIncidentView(id: string): Promise<IncidentView | null> {
  const row = await getDb().incident.findUnique({ where: { id }, include: includePeople });
  return row && toView(row);
}

export async function getIncident(
  id: string,
): Promise<{ incident: IncidentView; timeline: TimelineView[] } | null> {
  const incident = await findIncidentView(id);
  if (!incident) return null;
  const entries = await getDb().timelineEntry.findMany({
    where: { incidentId: id },
    select: {
      id: true,
      type: true,
      details: true,
      author: { select: { id: true, name: true } },
      createdAt: true,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  // The type and details columns are only written by addTimelineEntry.
  const timeline = entries.map(
    (entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() }) as TimelineView,
  );
  return { incident, timeline };
}

export async function listIncidents(): Promise<{
  open: IncidentSummary[];
  resolved: IncidentSummary[];
}> {
  const db = getDb();
  const [open, resolved] = await Promise.all([
    db.incident.findMany({
      where: { status: "open" },
      include: includePeople,
      orderBy: [{ declaredAt: "desc" }, { id: "desc" }],
    }),
    db.incident.findMany({
      where: { status: "resolved" },
      include: includePeople,
      orderBy: [{ resolvedAt: "desc" }, { id: "desc" }],
    }),
  ]);
  return { open: open.map(toSummary), resolved: resolved.map(toSummary) };
}
