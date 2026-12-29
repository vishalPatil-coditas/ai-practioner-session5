import { getDb } from "@/server/db";
import { notFound } from "@/server/http/errors";

/** Changes whenever anything under the incident changes. */
export async function getIncidentToken(id: string): Promise<string> {
  const incident = await getDb().incident.findUnique({
    where: { id },
    select: { revision: true },
  });
  if (!incident) throw notFound();
  return String(incident.revision);
}

/** Changes on any declare or change: nothing is deleted and revisions only rise. */
export async function getListToken(): Promise<string> {
  const { _count, _sum } = await getDb().incident.aggregate({
    _count: true,
    _sum: { revision: true },
  });
  return `${_count}.${_sum.revision ?? 0}`;
}
