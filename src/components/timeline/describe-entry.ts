import { OUTCOME_LABELS, STATUS_LABELS } from "@/lib/current-picture";
import type { TimelineView } from "@/lib/incidents";

/** What a timeline entry says happened. */
export function describeEntry(entry: TimelineView): string {
  switch (entry.type) {
    case "declared":
      return `Incident declared as ${entry.details.severity}`;
    case "severity_changed":
      return `Severity changed from ${entry.details.from} to ${entry.details.to}`;
    case "lead_changed":
      return `Lead changed from ${entry.details.from.name} to ${entry.details.to.name}`;
    case "comms_owner_changed": {
      const { from, to } = entry.details;
      return `Communications owner changed from ${from?.name ?? "unfilled"} to ${to?.name ?? "unfilled"}`;
    }
    case "impact_changed":
      return "Impact changed";
    case "understanding_changed":
      return "Current understanding changed";
    case "attempt_added":
      return `Attempted fix added: ${entry.details.description}`;
    case "attempt_outcome_changed": {
      const { description, old, new: outcome } = entry.details;
      return `Outcome of ${description}: ${OUTCOME_LABELS[old]} to ${OUTCOME_LABELS[outcome]}`;
    }
    case "action_added":
      return `Action added: ${entry.details.description} (${entry.details.owner.name})`;
    case "action_status_changed": {
      const { description, old, new: status } = entry.details;
      return `${description}: ${STATUS_LABELS[old]} to ${STATUS_LABELS[status]}`;
    }
    case "note":
    case "link":
      return entry.details.text;
    case "status_update_posted":
      return "Status update posted";
    case "incident_resolved":
      return "Incident resolved";
    case "incident_reopened":
      return "Incident reopened";
    case "follow_up_added":
      return `Follow-up added: ${entry.details.description} (${entry.details.owner.name})`;
    case "follow_up_done":
      return `Follow-up done: ${entry.details.description}`;
  }
}
