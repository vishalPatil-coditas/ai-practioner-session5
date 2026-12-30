import { notFound } from "@/server/http/errors";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { changeImpact, changeUnderstanding } from "@/server/incidents/picture";
import { getIncident } from "@/server/incidents/queries";
import { updateSchema } from "@/server/incidents/schemas";
import { assignCommsOwner, assignLead, changeSeverity } from "@/server/incidents/service";

export const GET = apiRoute<{ id: string }>({}, async ({ params }) => {
  const found = await getIncident(params.id);
  if (!found) throw notFound();
  return Response.json(found);
});

export const PATCH = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const change = await parseBody(request, updateSchema);
    const incident =
      "severity" in change
        ? await changeSeverity(user, params.id, change)
        : "leadId" in change
          ? await assignLead(user, params.id, change)
          : "impact" in change
            ? await changeImpact(user, params.id, change)
            : "understanding" in change
              ? await changeUnderstanding(user, params.id, change)
              : await assignCommsOwner(user, params.id, change);
    return Response.json({ incident });
  },
);
