import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { addAction } from "@/server/incidents/actions";
import { actionSchema } from "@/server/incidents/record-schemas";

export const POST = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, actionSchema);
    const action = await addAction(user, params.id, input);
    return Response.json({ action }, { status: 201 });
  },
);
