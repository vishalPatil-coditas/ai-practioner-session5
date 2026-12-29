import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { addAttempt } from "@/server/incidents/attempts";
import { attemptSchema } from "@/server/incidents/record-schemas";

export const POST = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, attemptSchema);
    const attempt = await addAttempt(user, params.id, input);
    return Response.json({ attempt }, { status: 201 });
  },
);
