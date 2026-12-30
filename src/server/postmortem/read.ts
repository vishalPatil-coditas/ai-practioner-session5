import type { Prisma } from "@/generated/prisma/client";
import { durationSeconds } from "@/lib/duration";
import { type PostmortemView, SECTION_FIELDS, type SectionView } from "@/lib/postmortem";
import { getDb } from "@/server/db";
import { listPostmortemFollowUps } from "@/server/followups/queries";
import { getIncident } from "@/server/incidents/queries";
import { listStatusUpdates } from "@/server/status/updates";
import { SECTION_KEYS } from "./keys";

export const sectionSelect = {
  key: true,
  body: true,
  version: true,
  updatedAt: true,
  updatedBy: { select: { id: true, name: true } },
} satisfies Prisma.PostmortemSectionSelect;

type SectionRow = Prisma.PostmortemSectionGetPayload<{ select: typeof sectionSelect }>;

export function toSectionView({ body, version, updatedAt, updatedBy }: SectionRow): SectionView {
  return { body, version, updatedAt: updatedAt.toISOString(), updatedBy };
}

/**
 * The written sections with the facts as the incident record has them now. Null before the first
 * resolve and for an unknown incident.
 */
export async function getPostmortem(
  incidentId: string,
  now = new Date(),
): Promise<PostmortemView | null> {
  // The incident is read first, so its revision is never newer than what is read after it.
  const found = await getIncident(incidentId);
  if (!found) return null;
  const postmortem = await getDb().postmortem.findUnique({
    where: { incidentId },
    select: { sections: { select: sectionSelect } },
  });
  if (!postmortem) return null;
  const statusUpdates = await listStatusUpdates(incidentId);
  const followUps = await listPostmortemFollowUps(incidentId, now);

  const { incident, attempts, actions, timeline } = found;
  const rows = new Map(postmortem.sections.map((row) => [row.key, row]));
  return {
    incident: {
      ...incident,
      durationSeconds: durationSeconds(incident.declaredAt, incident.resolvedAt),
    },
    attempts,
    actions,
    statusUpdates: statusUpdates.reverse(),
    timeline: timeline.reverse(),
    // A postmortem is created together with all its sections.
    sections: Object.fromEntries(
      SECTION_FIELDS.map((field) => [field, toSectionView(rows.get(SECTION_KEYS[field])!)]),
    ) as PostmortemView["sections"],
    followUps,
  };
}
