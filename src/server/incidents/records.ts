/** Reads of attempted fixes and actions. */
import type { Prisma } from "@/generated/prisma/client";
import type { ActionView, AttemptView } from "@/lib/current-picture";
import { getDb } from "@/server/db";

const personRef = { select: { id: true, name: true } } as const;
const includeAuthor = { author: personRef } satisfies Prisma.AttemptInclude;
const includePeople = {
  owner: { select: { id: true, name: true, banned: true } },
  createdBy: personRef,
} satisfies Prisma.ActionInclude;

const oldestFirst = [
  { createdAt: "asc" },
  { id: "asc" },
] satisfies Prisma.ActionOrderByWithRelationInput[];

type AttemptRow = Prisma.AttemptGetPayload<{ include: typeof includeAuthor }>;
type ActionRow = Prisma.ActionGetPayload<{ include: typeof includePeople }>;

function toAttempt(row: AttemptRow): AttemptView {
  const { id, description, outcome, author, createdAt, version } = row;
  return { id, description, outcome, author, createdAt: createdAt.toISOString(), version };
}

function toAction(row: ActionRow): ActionView {
  const { id, description, owner, status, createdBy, createdAt, version } = row;
  return {
    id,
    description,
    owner: { id: owner.id, name: owner.name, active: !owner.banned },
    status,
    createdBy,
    createdAt: createdAt.toISOString(),
    version,
  };
}

export async function findAttemptView(id: string): Promise<AttemptView> {
  const row = await getDb().attempt.findUniqueOrThrow({ where: { id }, include: includeAuthor });
  return toAttempt(row);
}

export async function findActionView(id: string): Promise<ActionView> {
  const row = await getDb().action.findUniqueOrThrow({ where: { id }, include: includePeople });
  return toAction(row);
}

export async function listAttempts(incidentId: string): Promise<AttemptView[]> {
  const rows = await getDb().attempt.findMany({
    where: { incidentId },
    include: includeAuthor,
    orderBy: oldestFirst,
  });
  return rows.map(toAttempt);
}

export async function listActions(incidentId: string): Promise<ActionView[]> {
  const rows = await getDb().action.findMany({
    where: { incidentId },
    include: includePeople,
    orderBy: oldestFirst,
  });
  return rows.map(toAction);
}
