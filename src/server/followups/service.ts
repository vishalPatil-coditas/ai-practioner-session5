import type { z } from "zod";
import type { FollowUpView } from "@/lib/follow-ups";
import type { CurrentUser } from "@/server/auth/session";
import { conflict, notFound } from "@/server/http/errors";
import { chooseMember } from "@/server/incidents/service";
import { writeIncident } from "@/server/incidents/write";
import { toDbDate } from "./dates";
import { findFollowUpView } from "./queries";
import type { followUpSchema } from "./schemas";

/** Allowed whether the incident is resolved or reopened, once it has a postmortem. */
export async function addFollowUp(
  actor: CurrentUser,
  incidentId: string,
  input: z.infer<typeof followUpSchema>,
  now = new Date(),
): Promise<FollowUpView> {
  const { description, ownerId, dueDate } = input;
  const id = await writeIncident(
    { actor, incidentId, requireOpen: false },
    async ({ tx, addEntry }) => {
      const postmortem = await tx.postmortem.findUnique({
        where: { incidentId },
        select: { id: true },
      });
      if (!postmortem) throw notFound();
      const owner = await chooseMember(tx, "ownerId", ownerId);
      const followUp = await tx.followUp.create({
        data: {
          postmortemId: postmortem.id,
          description,
          ownerId: owner.id,
          dueDate: toDbDate(dueDate),
          createdById: actor.id,
        },
        select: { id: true },
      });
      await addEntry("follow_up_added", { followUpId: followUp.id, description, owner });
      return followUp.id;
    },
  );
  return findFollowUpView(id, now);
}

/** Done is final: the first completion date stays, whatever is sent afterwards. */
export async function completeFollowUp(
  actor: CurrentUser,
  incidentId: string,
  followUpId: string,
  input: { version: number },
  now = new Date(),
): Promise<FollowUpView> {
  await writeIncident({ actor, incidentId, requireOpen: false }, async ({ tx, addEntry }) => {
    const followUp = await tx.followUp.findFirst({
      where: { id: followUpId, postmortem: { incidentId } },
    });
    if (!followUp) throw notFound();
    const { completedAt, version, description } = followUp;
    if (completedAt || input.version !== version) {
      throw conflict({ value: completedAt !== null, version });
    }

    await tx.followUp.update({
      where: { id: followUpId },
      data: { completedAt: now, completedById: actor.id, version: { increment: 1 } },
    });
    await addEntry("follow_up_done", { followUpId, description });
  });
  return findFollowUpView(followUpId, now);
}
