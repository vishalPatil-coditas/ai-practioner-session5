import type { IncidentStatus, Severity } from "@/generated/prisma/client";
import type { OverdueUpdate } from "@/lib/status";
import { hasRole } from "@/server/auth/roles";
import type { CurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { isMajor } from "@/server/incidents/major";
import { latestUpdates } from "./updates";

const UPDATE_INTERVAL_MS = 30 * 60 * 1000;

/** When the next update was due, if that time has come. Otherwise null. */
export function overdueSince(
  incident: { status: IncidentStatus; severity: Severity; majorSince: Date | null },
  lastUpdateAt: Date | null,
  now: Date,
): Date | null {
  const { status, severity, majorSince } = incident;
  if (status !== "open" || !isMajor(severity) || !majorSince) return null;

  const from = Math.max(majorSince.getTime(), lastUpdateAt?.getTime() ?? 0);
  const dueSince = new Date(from + UPDATE_INTERVAL_MS);
  return now >= dueSince ? dueSince : null;
}

/** Overdue incidents the user leads or owns communications for, SEV1 first. */
export async function listOverdueUpdates(
  user: CurrentUser,
  now = new Date(),
): Promise<OverdueUpdate[]> {
  // A viewer may still be named in a role, but cannot post.
  if (!hasRole(user, "member")) return [];

  const incidents = await getDb().incident.findMany({
    where: {
      status: "open",
      severity: { in: ["SEV1", "SEV2"] },
      OR: [{ leadId: user.id }, { commsOwnerId: user.id }],
    },
    select: {
      id: true,
      title: true,
      severity: true,
      status: true,
      isPractice: true,
      majorSince: true,
    },
    orderBy: [{ severity: "asc" }, { declaredAt: "desc" }, { id: "desc" }],
  });
  const latest = await latestUpdates(incidents.map((incident) => incident.id));

  return incidents.flatMap((incident) => {
    const { id: incidentId, title, severity, isPractice } = incident;
    const dueSince = overdueSince(incident, latest.get(incidentId)?.createdAt ?? null, now);
    if (!dueSince) return [];
    return [{ incidentId, title, severity, isPractice, dueSince: dueSince.toISOString() }];
  });
}
