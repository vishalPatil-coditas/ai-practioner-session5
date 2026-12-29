import type { IncidentView } from "@/lib/incidents";
import type { CurrentUser } from "@/server/auth/session";
import { incidentOpen } from "@/server/http/errors";
import { createDraftIfMissing } from "@/server/postmortem/draft";
import { majorSinceFor } from "./major";
import { findIncidentView } from "./queries";
import { writeIncident } from "./write";

/** Makes the incident read-only and, the first time, starts its postmortem. */
export async function resolveIncident(actor: CurrentUser, id: string): Promise<IncidentView> {
  await writeIncident({ actor, incidentId: id }, async ({ tx, addEntry }) => {
    await tx.incident.update({
      where: { id },
      data: { status: "resolved", resolvedAt: new Date() },
    });
    await createDraftIfMissing(tx, id);
    await addEntry("incident_resolved", {});
  });
  return (await findIncidentView(id))!;
}

/** A major incident starts a new update period from now. */
export async function reopenIncident(actor: CurrentUser, id: string): Promise<IncidentView> {
  await writeIncident(
    { actor, incidentId: id, requireOpen: false },
    async ({ tx, incident, addEntry }) => {
      if (incident.status === "open") throw incidentOpen();

      await tx.incident.update({
        where: { id },
        data: {
          status: "open",
          resolvedAt: null,
          majorSince: majorSinceFor(incident.severity, null, new Date()),
        },
      });
      await addEntry("incident_reopened", {});
    },
  );
  return (await findIncidentView(id))!;
}
