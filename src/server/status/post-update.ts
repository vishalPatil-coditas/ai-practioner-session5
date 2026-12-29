import { z } from "zod";
import type { StatusUpdateView } from "@/lib/status";
import type { CurrentUser } from "@/server/auth/session";
import { writeIncident } from "@/server/incidents/write";
import { getStatusUpdate } from "./updates";

export const statusUpdateSchema = z.object({
  body: z
    .string("Enter an update.")
    // PostgreSQL text cannot hold U+0000. It is invisible, so drop it: nobody could find it to fix.
    .overwrite((value) => value.replaceAll("\u0000", ""))
    .trim()
    .min(1, "Enter an update.")
    .max(5000, "Use at most 5000 characters."),
});

/** Updates are only ever added, so there is no version to check. */
export async function postStatusUpdate(
  actor: CurrentUser,
  incidentId: string,
  input: z.infer<typeof statusUpdateSchema>,
): Promise<StatusUpdateView> {
  const id = await writeIncident({ actor, incidentId }, async ({ tx, addEntry }) => {
    const update = await tx.statusUpdate.create({
      data: { incidentId, authorId: actor.id, body: input.body },
      select: { id: true },
    });
    await addEntry("status_update_posted", { updateId: update.id });
    return update.id;
  });
  return getStatusUpdate(id);
}
