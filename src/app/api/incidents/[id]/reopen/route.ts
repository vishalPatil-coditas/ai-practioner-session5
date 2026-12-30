import { apiRoute } from "@/server/http/route";
import { reopenIncident } from "@/server/incidents/resolve";

export const POST = apiRoute<{ id: string }>({ role: "member" }, async ({ params, user }) =>
  Response.json({ incident: await reopenIncident(user, params.id) }),
);
