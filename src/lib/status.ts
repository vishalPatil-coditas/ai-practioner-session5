/** Status updates as shown to signed-in users. Shared by the API and the screens. */
import type { IncidentSummary, PersonRef, Severity } from "./incidents";

export type StatusUpdateView = {
  id: string;
  body: string;
  author: PersonRef;
  createdAt: string;
};

export type StatusPageIncident = Pick<
  IncidentSummary,
  "id" | "title" | "severity" | "status" | "isPractice" | "resolvedAt"
> & { latestUpdate: Pick<StatusUpdateView, "body" | "createdAt"> | null };

export type StatusPage = { open: StatusPageIncident[]; resolved: StatusPageIncident[] };

export type OverdueUpdate = {
  incidentId: string;
  title: string;
  severity: Severity;
  isPractice: boolean;
  dueSince: string;
};
