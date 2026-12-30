import { z } from "zod";
import type { StatusUpdateView } from "@/lib/status";
import type { CurrentUser } from "@/server/auth/session";
import { writeIncident } from "@/server/incidents/write";
import { queueStatusEmails } from "@/server/mail/status-email";
import { getStatusUpdate } from "./updates";

export const statusUpdateSchema = z.object({
  body: z
    .string("Enter an update.")
    .trim()
    .min(1, "Enter an update.")
    .max(5000, "Use at most 5000 characters."),
});

/**
 * Updates are only ever added, so there is no version to check. The emails are queued with the
 * update; the caller sends `emailIds` once it has answered.
 */
export async function postStatusUpdate(
  actor: CurrentUser,
  incidentId: string,
  input: z.infer<typeof statusUpdateSchema>,
): Promise<{ update: StatusUpdateView; emailIds: string[] }> {
  const { id, emailIds } = await writeIncident(
    { actor, incidentId },
    async ({ tx, incident, addEntry }) => {
      const update = await tx.statusUpdate.create({
        data: { incidentId, authorId: actor.id, body: input.body },
        select: { id: true },
      });
      await addEntry("status_update_posted", { updateId: update.id });
      const emailIds = await queueStatusEmails(tx, incident, { id: update.id, body: input.body });
      return { id: update.id, emailIds };
    },
  );
  return { update: await getStatusUpdate(id), emailIds };
}
