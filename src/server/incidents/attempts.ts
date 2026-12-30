import type { AttemptOutcome, AttemptView } from "@/lib/current-picture";
import type { CurrentUser } from "@/server/auth/session";
import { notFound } from "@/server/http/errors";
import { findAttemptView } from "./records";
import { assertVersion, writeIncident } from "./write";

export async function addAttempt(
  actor: CurrentUser,
  incidentId: string,
  input: { description: string; outcome: AttemptOutcome },
): Promise<AttemptView> {
  const { description, outcome } = input;
  const id = await writeIncident({ actor, incidentId }, async ({ tx, addEntry }) => {
    const attempt = await tx.attempt.create({
      data: { incidentId, description, outcome, authorId: actor.id },
      select: { id: true },
    });
    await addEntry("attempt_added", { attemptId: attempt.id, description, outcome });
    return attempt.id;
  });
  return findAttemptView(id);
}

export async function changeAttemptOutcome(
  actor: CurrentUser,
  incidentId: string,
  attemptId: string,
  input: { outcome: AttemptOutcome; version: number },
): Promise<AttemptView> {
  const { outcome, version } = input;
  await writeIncident({ actor, incidentId }, async ({ tx, addEntry, noChange }) => {
    const attempt = await tx.attempt.findFirst({ where: { id: attemptId, incidentId } });
    if (!attempt) throw notFound();
    assertVersion(version, { value: attempt.outcome, version: attempt.version });
    if (outcome === attempt.outcome) return noChange();

    await tx.attempt.update({
      where: { id: attemptId },
      data: { outcome, version: { increment: 1 } },
    });
    await addEntry("attempt_outcome_changed", {
      attemptId,
      description: attempt.description,
      old: attempt.outcome,
      new: outcome,
    });
  });
  return findAttemptView(attemptId);
}
