import type { Prisma } from "@/generated/prisma/client";
import type { IncidentView, PersonRef, Severity } from "@/lib/incidents";
import { assertRole } from "@/server/auth/roles";
import type { CurrentUser } from "@/server/auth/session";
import { activeMemberWhere } from "@/server/auth/users";
import { getDb } from "@/server/db";
import { invalid } from "@/server/http/errors";
import { majorSinceFor } from "./major";
import { findIncidentView } from "./queries";
import type { DeclareInput } from "./schemas";
import { addTimelineEntry } from "./timeline";
import { assertVersion, writeIncident } from "./write";

type Tx = Prisma.TransactionClient;

const personRefSelect = { id: true, name: true } satisfies Prisma.UserSelect;

/** The person chosen for a role. Only active members can be chosen. */
export async function chooseMember(tx: Tx, field: string, id: string): Promise<PersonRef> {
  const member = await tx.user.findFirst({
    where: { ...activeMemberWhere, id },
    select: personRefSelect,
  });
  if (!member) throw invalid({ [field]: "Choose an active member." });
  return member;
}

/** The person holding a role now, who may since have been deactivated. */
function holder(tx: Tx, id: string): Promise<PersonRef> {
  return tx.user.findUniqueOrThrow({ where: { id }, select: personRefSelect });
}

/** The incident after a write. Nothing deletes incidents, so it is there. */
async function view(id: string): Promise<IncidentView> {
  return (await findIncidentView(id))!;
}

export async function declareIncident(
  actor: CurrentUser,
  input: DeclareInput,
): Promise<IncidentView> {
  assertRole(actor, "member");
  const { title, severity, leadId = actor.id, isPractice = false } = input;

  const id = await getDb().$transaction(async (tx) => {
    const lead = await chooseMember(tx, "leadId", leadId);
    const now = new Date();
    const incident = await tx.incident.create({
      data: {
        title,
        severity,
        isPractice,
        leadId: lead.id,
        declaredAt: now,
        majorSince: majorSinceFor(severity, null, now),
      },
      select: { id: true },
    });
    await addTimelineEntry(tx, {
      incidentId: incident.id,
      authorId: actor.id,
      type: "declared",
      details: { severity, lead, isPractice },
    });
    return incident.id;
  });
  return view(id);
}

export async function changeSeverity(
  actor: CurrentUser,
  id: string,
  input: { severity: Severity; version: number },
): Promise<IncidentView> {
  const { severity, version } = input;
  await writeIncident({ actor, incidentId: id }, async ({ tx, incident, addEntry, noChange }) => {
    assertVersion(version, { value: incident.severity, version: incident.severityVersion });
    if (severity === incident.severity) return noChange();

    await tx.incident.update({
      where: { id },
      data: {
        severity,
        severityVersion: { increment: 1 },
        majorSince: majorSinceFor(severity, incident.majorSince, new Date()),
      },
    });
    await addEntry("severity_changed", { from: incident.severity, to: severity });
  });
  return view(id);
}

export async function assignLead(
  actor: CurrentUser,
  id: string,
  input: { leadId: string; version: number },
): Promise<IncidentView> {
  const { leadId, version } = input;
  await writeIncident({ actor, incidentId: id }, async ({ tx, incident, addEntry, noChange }) => {
    assertVersion(version, { value: incident.leadId, version: incident.leadVersion });
    if (leadId === incident.leadId) return noChange();

    const to = await chooseMember(tx, "leadId", leadId);
    const from = await holder(tx, incident.leadId);
    await tx.incident.update({
      where: { id },
      data: { leadId, leadVersion: { increment: 1 } },
    });
    await addEntry("lead_changed", { from, to });
  });
  return view(id);
}

export async function assignCommsOwner(
  actor: CurrentUser,
  id: string,
  input: { commsOwnerId: string | null; version: number },
): Promise<IncidentView> {
  const { commsOwnerId, version } = input;
  await writeIncident({ actor, incidentId: id }, async ({ tx, incident, addEntry, noChange }) => {
    assertVersion(version, {
      value: incident.commsOwnerId,
      version: incident.commsOwnerVersion,
    });
    if (commsOwnerId === incident.commsOwnerId) return noChange();

    const to = commsOwnerId === null ? null : await chooseMember(tx, "commsOwnerId", commsOwnerId);
    const from = incident.commsOwnerId === null ? null : await holder(tx, incident.commsOwnerId);
    await tx.incident.update({
      where: { id },
      data: { commsOwnerId, commsOwnerVersion: { increment: 1 } },
    });
    await addEntry("comms_owner_changed", { from, to });
  });
  return view(id);
}
