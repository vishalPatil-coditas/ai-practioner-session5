import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IncidentHeader } from "@/components/incident/header";
import { IncidentRoles } from "@/components/incident/roles";
import { LiveProvider } from "@/components/live/live-provider";
import { Timeline } from "@/components/timeline/timeline";
import { hasRole } from "@/server/auth/roles";
import { requirePageUser } from "@/server/auth/session";
import { listActiveMembers } from "@/server/auth/users";
import { getIncident } from "@/server/incidents/queries";

export const metadata: Metadata = { title: "Incident · Incident Response" };

export default async function IncidentPage({ params }: PageProps<"/incidents/[id]">) {
  const { id } = await params;
  const user = await requirePageUser({ returnTo: `/incidents/${id}` });
  const found = await getIncident(id);
  if (!found) notFound();

  const { incident, timeline } = found;
  const canEdit = hasRole(user, "member") && incident.status === "open";
  return (
    <LiveProvider url={`/api/incidents/${incident.id}/revision`} token={String(incident.revision)}>
      <IncidentHeader incident={incident} />
      <IncidentRoles incident={incident} members={canEdit ? await listActiveMembers() : null} />
      <Timeline entries={timeline} />
    </LiveProvider>
  );
}
