import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { addNote } from "@/server/incidents/notes";
import { noteSchema } from "@/server/incidents/record-schemas";

export const POST = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const incident = await addNote(user, params.id, await parseBody(request, noteSchema));
    return Response.json({ incident }, { status: 201 });
  },
);
