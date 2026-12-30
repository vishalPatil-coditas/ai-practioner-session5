/** Incidents as shown to signed-in users. Shared by the API and the screens. */
import type { TimelineEntryType } from "@/server/incidents/timeline";

export type Severity = "SEV1" | "SEV2" | "SEV3";

export const SEVERITY_MEANINGS: Record<Severity, string> = {
  SEV1: "full outage",
  SEV2: "serious degradation",
  SEV3: "minor",
};

export type PersonRef = { id: string; name: string };
/** `active` is false once the person is deactivated. */
export type Person = PersonRef & { active: boolean };

export function personLabel({ name, active }: Person): string {
  return active ? name : `${name} (deactivated)`;
}

export type IncidentSummary = {
  id: string;
  title: string;
  severity: Severity;
  status: "open" | "resolved";
  isPractice: boolean;
  lead: Person;
  declaredAt: string;
  resolvedAt: string | null;
};

export type IncidentView = IncidentSummary & {
  commsOwner: Person | null;
  majorSince: string | null;
  revision: number;
  severityVersion: number;
  leadVersion: number;
  commsOwnerVersion: number;
};

/** What each timeline entry type stores. Names are kept as they were at the time. */
export type TimelineDetails = {
  declared: { severity: Severity; lead: PersonRef; isPractice: boolean };
  severity_changed: { from: Severity; to: Severity };
  lead_changed: { from: PersonRef; to: PersonRef };
  comms_owner_changed: { from: PersonRef | null; to: PersonRef | null };
};

export type TimelineView = {
  [Type in TimelineEntryType]: {
    id: string;
    type: Type;
    details: TimelineDetails[Type];
    author: PersonRef;
    createdAt: string;
  };
}[TimelineEntryType];
