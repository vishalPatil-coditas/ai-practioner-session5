import type { ActionStatus, ActionView } from "@/lib/current-picture";
import type { CurrentUser } from "@/server/auth/session";
import { notFound } from "@/server/http/errors";
import { findActionView } from "./records";
import { chooseMember } from "./service";
import { assertVersion, writeIncident } from "./write";

export async function addAction(
  actor: CurrentUser,
  incidentId: string,
  input: { description: string; ownerId: string },
): Promise<ActionView> {
  const { description, ownerId } = input;
  const id = await writeIncident({ actor, incidentId }, async ({ tx, addEntry }) => {
    const owner = await chooseMember(tx, "ownerId", ownerId);
    const action = await tx.action.create({
      data: { incidentId, description, ownerId: owner.id, createdById: actor.id },
      select: { id: true },
    });
    await addEntry("action_added", { actionId: action.id, description, owner });
    return action.id;
  });
  return findActionView(id);
}

export async function changeActionStatus(
  actor: CurrentUser,
  incidentId: string,
  actionId: string,
  input: { status: ActionStatus; version: number },
): Promise<ActionView> {
  const { status, version } = input;
  await writeIncident({ actor, incidentId }, async ({ tx, addEntry, noChange }) => {
    const action = await tx.action.findFirst({ where: { id: actionId, incidentId } });
    if (!action) throw notFound();
    assertVersion(version, { value: action.status, version: action.version });
    if (status === action.status) return noChange();

    await tx.action.update({
      where: { id: actionId },
      data: { status, version: { increment: 1 } },
    });
    await addEntry("action_status_changed", {
      actionId,
      description: action.description,
      old: action.status,
      new: status,
    });
  });
  return findActionView(actionId);
}
