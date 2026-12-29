import { followUpSchema } from "@/server/followups/schemas";
import { addFollowUp } from "@/server/followups/service";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";

export const POST = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, followUpSchema);
    const followUp = await addFollowUp(user, params.id, input);
    return Response.json({ followUp }, { status: 201 });
  },
);
