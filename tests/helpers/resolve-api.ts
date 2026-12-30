import { POST as reopenRoute } from "@/app/api/incidents/[id]/reopen/route";
import { POST as resolveRoute } from "@/app/api/incidents/[id]/resolve/route";
import { call } from "./http";

export const resolve = (cookie: string | undefined, id: string, origin?: string | null) =>
  call(resolveRoute, { id }, { method: "POST", cookie, origin });
export const reopen = (cookie: string | undefined, id: string, origin?: string | null) =>
  call(reopenRoute, { id }, { method: "POST", cookie, origin });
