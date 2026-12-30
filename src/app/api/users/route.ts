import { z } from "zod";
import { emailSchema } from "@/lib/validation";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { inviteUser, listUsers } from "@/server/users/service";

const inviteSchema = z.object({
  email: emailSchema,
  role: z.enum(["member", "viewer"], "Choose member or viewer."),
});

export const GET = apiRoute({ role: "admin" }, async ({ user }) =>
  Response.json({ users: await listUsers(user) }),
);

export const POST = apiRoute({ role: "admin" }, async ({ request, user }) =>
  Response.json(await inviteUser(user, await parseBody(request, inviteSchema)), { status: 201 }),
);
