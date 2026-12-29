import { z } from "zod";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { getPreferences, savePreferences } from "@/server/users/preferences";

const preferencesSchema = z.object({
  statusEmails: z.boolean("Choose on or off."),
});

export const GET = apiRoute({}, async ({ user }) => Response.json(await getPreferences(user.id)));

/** Open to viewers too: it changes nothing about an incident. */
export const PATCH = apiRoute({}, async ({ request, user }) => {
  const preferences = await parseBody(request, preferencesSchema);
  return Response.json(await savePreferences(user.id, preferences));
});
