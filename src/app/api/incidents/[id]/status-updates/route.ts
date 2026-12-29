import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { postStatusUpdate, statusUpdateSchema } from "@/server/status/post-update";

export const POST = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, statusUpdateSchema);
    const update = await postStatusUpdate(user, params.id, input);
    return Response.json({ update }, { status: 201 });
  },
);
