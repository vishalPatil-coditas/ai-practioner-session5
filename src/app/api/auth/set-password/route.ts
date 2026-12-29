import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { nameSchema, passwordSchema } from "@/lib/validation";
import { getAuth } from "@/server/auth/auth";
import { deleteLinks, findLinkUser } from "@/server/auth/links";
import { getDb } from "@/server/db";
import { invalid } from "@/server/http/errors";
import { publicRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";

const schema = z.object({
  token: z.string().max(200),
  password: passwordSchema,
  name: z.string().optional(),
});

const linkNoLongerWorks = () => invalid({ token: "This link no longer works." });

/** Sets a password from an invite or reset link. An invitee also gives their name. */
export const POST = publicRoute(async ({ request }) => {
  const { token, password, name } = await parseBody(request, schema);

  const user = await findLinkUser(token);
  if (!user) throw linkNoLongerWorks();

  if (!user.name) {
    const parsed = nameSchema.safeParse(name);
    if (!parsed.success) throw invalid({ name: parsed.error.issues[0]!.message });
    // Before the password, so an account can never become active without a name.
    await getDb().user.update({ where: { id: user.id }, data: { name: parsed.data } });
  }

  try {
    // Spends the token, ends the user's sessions and saves the hash in one transaction.
    await getAuth().api.resetPassword({ body: { token, newPassword: password } });
  } catch (error) {
    // Lengths are checked above, so a refusal here means another request used the link first.
    if (isAPIError(error) && error.statusCode === 400) throw linkNoLongerWorks();
    throw error;
  }
  // The reset ends the sessions before it saves the hash, so a sign-in with the old password can
  // still slip in until it commits. This ends that one; sign-in itself refuses any made later.
  await getDb().session.deleteMany({ where: { userId: user.id } });
  await deleteLinks(getDb(), user.id);
  return Response.json({ ok: true });
});
