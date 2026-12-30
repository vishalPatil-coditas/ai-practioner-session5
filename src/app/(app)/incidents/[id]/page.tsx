import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IncidentActions } from "@/components/incident/actions";
import { IncidentAttempts } from "@/components/incident/attempts";
import { CurrentPicture } from "@/components/incident/current-picture";
import { IncidentHeader } from "@/components/incident/header";
import { JumpBar } from "@/components/incident/jump-bar";
import { NoteComposer } from "@/components/incident/note-composer";
import { ResolveButton } from "@/components/incident/resolve-button";
import { IncidentRoles } from "@/components/incident/roles";
import { LiveProvider } from "@/components/live/live-provider";
import { StatusUpdates } from "@/components/status/status-updates";
import { Timeline } from "@/components/timeline/timeline";
import { hasRole } from "@/server/auth/roles";
import { requirePageUser } from "@/server/auth/session";
import { listActiveMembers } from "@/server/auth/users";
import { getIncident } from "@/server/incidents/queries";
import { listStatusUpdates } from "@/server/status/updates";

export const metadata: Metadata = { title: "Incident · Incident Response" };

export default async function IncidentPage({ params }: PageProps<"/incidents/[id]">) {
  const { id } = await params;
  const user = await requirePageUser({ returnTo: `/incidents/${id}` });
  const found = await getIncident(id);
  if (!found) notFound();

  const { incident, timeline, attempts, actions } = found;
  const updates = await listStatusUpdates(incident.id);
  const resolved = incident.status === "resolved";
  const member = hasRole(user, "member");
  const canEdit = member && !resolved;
  const members = canEdit ? await listActiveMembers() : null;
  // The first resolve creates it, in the same transaction as this entry.
  const hasPostmortem = timeline.some((entry) => entry.type === "incident_resolved");
  const block = { incidentId: incident.id, userId: user.id, resolved };
  return (
    <LiveProvider
      url={`/api/incidents/${incident.id}/revision`}
      token={String(incident.revision)}
      checkOnMount
    >
      <IncidentHeader incident={incident} hasPostmortem={hasPostmortem}>
        {member && <ResolveButton incidentId={incident.id} status={incident.status} />}
      </IncidentHeader>
      <JumpBar />
      <div id="s-summary" tabIndex={-1} className="scroll-mt-28">
        <IncidentRoles incident={incident} members={members} />
      </div>
      <div className="grid grid-cols-1 items-start gap-4 min-[960px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid grid-cols-1 gap-4">
          <CurrentPicture incident={incident} userId={user.id} canEdit={canEdit} />
          <IncidentActions
            {...block}
            actions={actions}
            members={members}
            revision={incident.revision}
          />
          <IncidentAttempts
            {...block}
            attempts={attempts}
            canEdit={canEdit}
            revision={incident.revision}
          />
        </div>
        <div className="grid grid-cols-1 gap-4">
          <StatusUpdates
            {...block}
            updates={updates}
            canEdit={canEdit}
            isPractice={incident.isPractice}
          />
          <div id="s-timeline" tabIndex={-1} className="scroll-mt-28">
            <Timeline entries={timeline}>
              <NoteComposer {...block} canEdit={canEdit} />
            </Timeline>
          </div>
        </div>
      </div>
    </LiveProvider>
  );
}
