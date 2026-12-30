import { POST as postRoute } from "@/app/api/incidents/[id]/status-updates/route";
import { GET as overdueRoute } from "@/app/api/me/overdue-updates/route";
import { GET as statusRoute } from "@/app/api/status/route";
import { getDb } from "@/server/db";
import { call } from "./http";

export const postUpdate = (cookie: string | undefined, id: string, body: object) =>
  call(postRoute, { id }, { method: "POST", cookie, body });
export const statusPage = (cookie?: string) => call(statusRoute, {}, { cookie });
export const overdueUpdates = (cookie?: string) => call(overdueRoute, {}, { cookie });

export const storedUpdates = () => getDb().statusUpdate.findMany({ orderBy: { id: "asc" } });
