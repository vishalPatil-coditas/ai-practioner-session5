import type { Prisma } from "@/generated/prisma/client";
import type { ActionView, AttemptView } from "@/lib/current-picture";
import type { IncidentSummary, IncidentView, Person, TimelineView } from "@/lib/incidents";
import { getDb } from "@/server/db";
import type { ListFilters } from "./filters";
import { listActions, listAttempts } from "./records";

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
  const { impact, understanding, impactVersion, understandingVersion } = row;
  return {
    ...toSummary(row),
    commsOwner: row.commsOwner && toPerson(row.commsOwner),
    majorSince: row.majorSince?.toISOString() ?? null,
    revision,
    severityVersion,
    leadVersion,
    commsOwnerVersion,
    impact,
    understanding,
    impactVersion,
    understandingVersion,
  };
}

export async function findIncidentView(id: string): Promise<IncidentView | null> {
  const row = await getDb().incident.findUnique({ where: { id }, include: includePeople });
  return row && toView(row);
}

export async function getIncident(id: string): Promise<{
  incident: IncidentView;
  timeline: TimelineView[];
  attempts: AttemptView[];
  actions: ActionView[];
} | null> {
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
  const [attempts, actions] = await Promise.all([listAttempts(id), listActions(id)]);
  return { incident, timeline, attempts, actions };
}

export async function listIncidents({ q, status, severity, practice }: ListFilters = {}): Promise<{
  open: IncidentSummary[];
  resolved: IncidentSummary[];
}> {
  const db = getDb();
  // Prisma leaves % and _ as LIKE wildcards, so they are escaped to match themselves.
  const title = q
    ? { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const }
    : undefined;
  const find = (
    list: IncidentSummary["status"],
    newest: Prisma.IncidentOrderByWithRelationInput,
  ) =>
    status && status !== list
      ? []
      : db.incident.findMany({
          where: { status: list, severity, isPractice: practice, title },
          include: includePeople,
          orderBy: [newest, { id: "desc" }],
        });
  const [open, resolved] = await Promise.all([
    find("open", { declaredAt: "desc" }),
    find("resolved", { resolvedAt: "desc" }),
  ]);
  return { open: open.map(toSummary), resolved: resolved.map(toSummary) };
}
