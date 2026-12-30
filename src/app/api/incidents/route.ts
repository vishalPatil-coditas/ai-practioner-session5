import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { listIncidents } from "@/server/incidents/queries";
import { declareSchema } from "@/server/incidents/schemas";
import { declareIncident } from "@/server/incidents/service";

export const GET = apiRoute({}, async () => Response.json(await listIncidents()));

export const POST = apiRoute({ role: "member" }, async ({ request, user }) => {
  const incident = await declareIncident(user, await parseBody(request, declareSchema));
  return Response.json({ incident }, { status: 201 });
});
