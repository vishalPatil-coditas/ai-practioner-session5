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
  }
}
