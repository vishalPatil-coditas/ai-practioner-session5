import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { saveSection, sectionSchema } from "@/server/postmortem/sections";

export const PATCH = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, sectionSchema);
    return Response.json(await saveSection(user, params.id, input));
  },
);
