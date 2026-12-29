import * as followUpRoute from "@/app/api/incidents/[id]/postmortem/follow-ups/[followUpId]/route";
import * as followUpsRoute from "@/app/api/incidents/[id]/postmortem/follow-ups/route";
import * as listRoute from "@/app/api/follow-ups/route";
import { getDb } from "@/server/db";
import { call } from "./http";
import { incidentData } from "./incident-api";
import { createTestIncident } from "./incidents";
import { resolve } from "./resolve-api";

export { followUpRoute, followUpsRoute, listRoute };

export const addFollowUp = (
  cookie: string | undefined,
  id: string,
  body: object,
  origin?: string | null,
) => call(followUpsRoute.POST, { id }, { method: "POST", cookie, body, origin });
export const patchFollowUp = (
  cookie: string | undefined,
  id: string,
  followUpId: string,
  body: object,
  origin?: string | null,
) => call(followUpRoute.PATCH, { id, followUpId }, { method: "PATCH", cookie, body, origin });
export const listFollowUps = (cookie?: string) => call(listRoute.GET, {}, { cookie });

/** An incident with a postmortem, which its first resolve creates. */
export async function postmortemIncident(
  member: Parameters<typeof createTestIncident>[0] & { cookie: string },
  input: Parameters<typeof createTestIncident>[1] = {},
): Promise<string> {
  const { id } = await createTestIncident(member, input);
  await resolve(member.cookie, id);
  return id;
}

export const storedFollowUps = () => getDb().followUp.findMany({ orderBy: { id: "asc" } });

/** `incidentData` plus the follow-ups. */
export async function followUpData() {
  return { ...(await incidentData()), followUps: await storedFollowUps() };
}
