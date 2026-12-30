import { invalid } from "@/server/http/errors";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { parseListFilters } from "@/server/incidents/filters";
import { listIncidents } from "@/server/incidents/queries";
import { declareSchema } from "@/server/incidents/schemas";
import { declareIncident } from "@/server/incidents/service";

export const GET = apiRoute({}, async ({ request }) => {
  const { filters, fields } = parseListFilters(new URL(request.url).searchParams);
  if (Object.keys(fields).length) throw invalid(fields);
  return Response.json(await listIncidents(filters));
});

export const POST = apiRoute({ role: "member" }, async ({ request, user }) => {
  const incident = await declareIncident(user, await parseBody(request, declareSchema));
  return Response.json({ incident }, { status: 201 });
});
