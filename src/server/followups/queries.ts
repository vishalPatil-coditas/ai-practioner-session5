/** Reads of follow-ups. */
import type { Prisma } from "@/generated/prisma/client";
import type { FollowUpList, FollowUpView } from "@/lib/follow-ups";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { dateInZone, followUpState, fromDbDate, onTimeShare } from "./dates";

const includeOwner = {
  owner: { select: { id: true, name: true, banned: true } },
} satisfies Prisma.FollowUpInclude;

/** Open ones first by due date, then done ones, newest first. */
const listOrder = [
  { completedAt: { sort: "desc", nulls: "first" } },
  { dueDate: "asc" },
  { createdAt: "asc" },
  { id: "asc" },
] satisfies Prisma.FollowUpOrderByWithRelationInput[];

type FollowUpRow = Prisma.FollowUpGetPayload<{ include: typeof includeOwner }>;

const today = (now: Date) => dateInZone(now, getEnv().TEAM_TIME_ZONE);

function toView(row: FollowUpRow, day: string): FollowUpView {
  const { id, description, owner, completedAt, version } = row;
  const dueDate = fromDbDate(row.dueDate);
  return {
    id,
    description,
    owner: { id: owner.id, name: owner.name, active: !owner.banned },
    dueDate,
    completedAt: completedAt?.toISOString() ?? null,
    state: followUpState({ dueDate, completedAt }, day),
    version,
  };
}

export async function findFollowUpView(id: string, now: Date): Promise<FollowUpView> {
  const row = await getDb().followUp.findUniqueOrThrow({ where: { id }, include: includeOwner });
  return toView(row, today(now));
}

export async function listPostmortemFollowUps(
  incidentId: string,
  now: Date,
): Promise<FollowUpView[]> {
  const rows = await getDb().followUp.findMany({
    where: { postmortem: { incidentId } },
    include: includeOwner,
    orderBy: listOrder,
  });
  const day = today(now);
  return rows.map((row) => toView(row, day));
}

/** Every follow-up of every incident, with the on-time share. */
export async function listFollowUps(now = new Date()): Promise<FollowUpList> {
  const rows = await getDb().followUp.findMany({
    include: {
      ...includeOwner,
      postmortem: { select: { incident: { select: { id: true, title: true, isPractice: true } } } },
    },
    orderBy: listOrder,
  });
  const day = today(now);
  return {
    today: day,
    items: rows.map((row) => ({ ...toView(row, day), incident: row.postmortem.incident })),
    onTime: onTimeShare(
      rows.map(({ dueDate, completedAt, postmortem }) => ({
        dueDate: fromDbDate(dueDate),
        completedAt,
        isPractice: postmortem.incident.isPractice,
      })),
      day,
      getEnv().TEAM_TIME_ZONE,
    ),
  };
}
