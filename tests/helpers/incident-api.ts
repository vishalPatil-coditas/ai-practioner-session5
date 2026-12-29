import { GET as getRoute, PATCH as patchRoute } from "@/app/api/incidents/[id]/route";
import { GET as listRoute, POST as postRoute } from "@/app/api/incidents/route";
import { getDb } from "@/server/db";
import { call } from "./http";

export const list = (cookie?: string) => call(listRoute, {}, { cookie });
export const declare = (cookie: string | undefined, body: object) =>
  call(postRoute, {}, { method: "POST", cookie, body });
export const read = (cookie: string | undefined, id: string) => call(getRoute, { id }, { cookie });
export const patch = (cookie: string | undefined, id: string, body: object) =>
  call(patchRoute, { id }, { method: "PATCH", cookie, body });

/** Everything a write could change, to compare before and after. */
export async function incidentData() {
  const db = getDb();
  return {
    incidents: await db.incident.findMany({ orderBy: { id: "asc" } }),
    entries: await db.timelineEntry.findMany({ orderBy: { id: "asc" } }),
  };
}
