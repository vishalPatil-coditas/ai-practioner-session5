import { z } from "zod";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { changeRole, deactivateUser, resendInvite } from "@/server/users/service";

/** Exactly one change per request. */
const changeSchema = z.union([
  z.strictObject({ role: z.enum(["admin", "member", "viewer"]) }),
  z.strictObject({ active: z.literal(false) }),
  z.strictObject({ resendInvite: z.literal(true) }),
]);

export const PATCH = apiRoute<{ id: string }>(
  { role: "admin" },
  async ({ request, params, user }) => {
    const change = await parseBody(request, changeSchema);
    if ("resendInvite" in change) return Response.json(await resendInvite(user, params.id));
    const updated =
      "role" in change
        ? await changeRole(user, params.id, change.role)
        : await deactivateUser(user, params.id);
    return Response.json({ user: updated });
  },
);
