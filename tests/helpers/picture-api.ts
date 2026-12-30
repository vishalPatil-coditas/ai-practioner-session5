import { PATCH as patchActionRoute } from "@/app/api/incidents/[id]/actions/[actionId]/route";
import { POST as postActionRoute } from "@/app/api/incidents/[id]/actions/route";
import { PATCH as patchAttemptRoute } from "@/app/api/incidents/[id]/attempts/[attemptId]/route";
import { POST as postAttemptRoute } from "@/app/api/incidents/[id]/attempts/route";
import { POST as postNoteRoute } from "@/app/api/incidents/[id]/notes/route";
import { getDb } from "@/server/db";
import { call } from "./http";
import { incidentData } from "./incident-api";

export const addAttempt = (cookie: string | undefined, id: string, body: object) =>
  call(postAttemptRoute, { id }, { method: "POST", cookie, body });
export const patchAttempt = (
  cookie: string | undefined,
  id: string,
  attemptId: string,
  body: object,
) => call(patchAttemptRoute, { id, attemptId }, { method: "PATCH", cookie, body });
export const addAction = (cookie: string | undefined, id: string, body: object) =>
  call(postActionRoute, { id }, { method: "POST", cookie, body });
export const patchAction = (
  cookie: string | undefined,
  id: string,
  actionId: string,
  body: object,
) => call(patchActionRoute, { id, actionId }, { method: "PATCH", cookie, body });
export const addNote = (cookie: string | undefined, id: string, body: object) =>
  call(postNoteRoute, { id }, { method: "POST", cookie, body });

/** `incidentData` plus the attempted fixes and actions. */
export async function pictureData() {
  const db = getDb();
  return {
    ...(await incidentData()),
    attempts: await db.attempt.findMany({ orderBy: { id: "asc" } }),
    actions: await db.action.findMany({ orderBy: { id: "asc" } }),
  };
}
