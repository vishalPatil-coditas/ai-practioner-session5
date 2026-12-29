import { apiRoute } from "@/server/http/route";
import { getIncidentToken } from "@/server/incidents/revision";

export const GET = apiRoute<{ id: string }>({}, async ({ params }) =>
  Response.json(
    { token: await getIncidentToken(params.id) },
    { headers: { "cache-control": "no-store" } },
  ),
);
