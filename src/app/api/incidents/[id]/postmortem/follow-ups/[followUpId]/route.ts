import { doneSchema } from "@/server/followups/schemas";
import { completeFollowUp } from "@/server/followups/service";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";

export const PATCH = apiRoute<{ id: string; followUpId: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, doneSchema);
    const followUp = await completeFollowUp(user, params.id, params.followUpId, input);
    return Response.json({ followUp });
  },
);
