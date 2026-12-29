import type { IncidentView } from "@/lib/incidents";
import { isWebAddress } from "@/lib/links";
import type { CurrentUser } from "@/server/auth/session";
import { findIncidentView } from "./queries";
import { writeIncident } from "./write";

/** A note lives only on the timeline. Text that is just an address is recorded as a link. */
export async function addNote(
  actor: CurrentUser,
  incidentId: string,
  { text }: { text: string },
): Promise<IncidentView> {
  await writeIncident({ actor, incidentId }, ({ addEntry }) =>
    addEntry(isWebAddress(text) ? "link" : "note", { text }),
  );
  return (await findIncidentView(incidentId))!;
}
