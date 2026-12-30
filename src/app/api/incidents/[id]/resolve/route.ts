import { apiRoute } from "@/server/http/route";
import { resolveIncident } from "@/server/incidents/resolve";

export const POST = apiRoute<{ id: string }>({ role: "member" }, async ({ params, user }) =>
  Response.json({ incident: await resolveIncident(user, params.id) }),
);
