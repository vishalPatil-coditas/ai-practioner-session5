/** Impact and current understanding, each with its own version. */
import type { IncidentView } from "@/lib/incidents";
import type { CurrentUser } from "@/server/auth/session";
import { findIncidentView } from "./queries";
import { assertVersion, writeIncident } from "./write";

async function changeText(
  actor: CurrentUser,
  id: string,
  field: "impact" | "understanding",
  text: string,
  version: number,
): Promise<IncidentView> {
  const versionField = `${field}Version` as const;
  await writeIncident({ actor, incidentId: id }, async ({ tx, incident, addEntry, noChange }) => {
    assertVersion(version, { value: incident[field], version: incident[versionField] });
    if (text === incident[field]) return noChange();

    await tx.incident.update({
      where: { id },
      data: { [field]: text, [versionField]: { increment: 1 } },
    });
    await addEntry(`${field}_changed`, { old: incident[field], new: text });
  });
  return (await findIncidentView(id))!;
}

export function changeImpact(
  actor: CurrentUser,
  id: string,
  input: { impact: string; version: number },
): Promise<IncidentView> {
  return changeText(actor, id, "impact", input.impact, input.version);
}

export function changeUnderstanding(
  actor: CurrentUser,
  id: string,
  input: { understanding: string; version: number },
): Promise<IncidentView> {
  return changeText(actor, id, "understanding", input.understanding, input.version);
}
