/** The postmortem as shown to signed-in users. Shared by the API, the export and the screens. */
import type { ActionView, AttemptView } from "./current-picture";
import type { FollowUpView } from "./follow-ups";
import type { IncidentView, PersonRef, TimelineView } from "./incidents";
import type { StatusUpdateView } from "./status";

/** The written sections, in the order they are shown. */
export const SECTION_FIELDS = ["summary", "rootCause", "wentWell", "toImprove"] as const;

export type SectionField = (typeof SECTION_FIELDS)[number];

export const SECTION_LABELS: Record<SectionField, string> = {
  summary: "Summary",
  rootCause: "Root cause",
  wentWell: "What went well",
  toImprove: "What to improve",
};

export type SectionView = {
  body: string;
  version: number;
  updatedAt: string;
  /** Null until someone writes it. */
  updatedBy: PersonRef | null;
};

/** Lists are oldest first, so the record reads as a story. Follow-ups are in their own order. */
export type PostmortemView = {
  incident: IncidentView & { durationSeconds: number | null };
  attempts: AttemptView[];
  actions: ActionView[];
  statusUpdates: StatusUpdateView[];
  timeline: TimelineView[];
  sections: Record<SectionField, SectionView>;
  followUps: FollowUpView[];
};
