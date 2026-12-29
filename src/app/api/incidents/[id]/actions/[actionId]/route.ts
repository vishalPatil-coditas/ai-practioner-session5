import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { changeActionStatus } from "@/server/incidents/actions";
import { statusSchema } from "@/server/incidents/record-schemas";

export const PATCH = apiRoute<{ id: string; actionId: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, statusSchema);
    const action = await changeActionStatus(user, params.id, params.actionId, input);
    return Response.json({ action });
  },
);
