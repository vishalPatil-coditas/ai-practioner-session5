import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { changeAttemptOutcome } from "@/server/incidents/attempts";
import { outcomeSchema } from "@/server/incidents/record-schemas";

export const PATCH = apiRoute<{ id: string; attemptId: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, outcomeSchema);
    const attempt = await changeAttemptOutcome(user, params.id, params.attemptId, input);
    return Response.json({ attempt });
  },
);
