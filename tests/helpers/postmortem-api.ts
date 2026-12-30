import * as exportRoute from "@/app/api/incidents/[id]/postmortem/export/route";
import * as postmortemRoute from "@/app/api/incidents/[id]/postmortem/route";
import * as sectionsRoute from "@/app/api/incidents/[id]/postmortem/sections/route";
import { getDb } from "@/server/db";
import { call } from "./http";

export { exportRoute, postmortemRoute, sectionsRoute };

export const readPostmortem = (cookie: string | undefined, id: string) =>
  call(postmortemRoute.GET, { id }, { cookie });
export const saveSection = (
  cookie: string | undefined,
  id: string,
  body: object,
  origin?: string | null,
) => call(sectionsRoute.PATCH, { id }, { method: "PATCH", cookie, body, origin });

/** Not `call`: the file is Markdown, and only errors are JSON. */
export async function exportFile(cookie: string | undefined, id: string) {
  const response = await exportRoute.GET(
    new Request("http://localhost:3000/api/test", { headers: cookie ? { cookie } : {} }),
    { params: Promise.resolve({ id }) },
  );
  return { status: response.status, text: await response.text(), headers: response.headers };
}

export const storedSections = () => getDb().postmortemSection.findMany({ orderBy: { key: "asc" } });
