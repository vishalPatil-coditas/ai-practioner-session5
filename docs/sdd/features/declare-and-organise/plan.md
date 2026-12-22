# F02 Declare and organise: plan

Builds on [F01's shared interfaces](../access-and-users/plan.md#shared-interfaces-later-features-use-these). Covers the rest of T-04.

## Approach

- All incident writes go through one wrapper. It locks the incident row (`SELECT … FOR UPDATE`), so version checks cannot race.
- S03 and S05 are server components that read through the services. Client components only send changes and then call `router.refresh()`. F03 relies on this, and later blocks follow it.
- Timeline details store names with IDs.

## Shared interfaces (later features use these)

```ts
// src/server/incidents/write.ts : the only way to change an incident or anything under it
type IncidentWrite = {
  tx: Prisma.TransactionClient;
  incident: Incident;          // locked, current row
  actor: CurrentUser;
  addEntry(type: TimelineEntryType, details: Prisma.InputJsonObject): Promise<void>;
  noChange(): void;            // leave revision as it is
};
writeIncident<T>(
  options: { actor: CurrentUser; incidentId: string; requireOpen?: boolean },  // requireOpen defaults to true
  change: (write: IncidentWrite) => Promise<T>,
): Promise<T>;
// 403 unless member; 404; 409 incident_resolved; runs change; revision + 1; one transaction

assertVersion(sent: number, current: { value: unknown; version: number }): void;  // throws 409 conflict

// src/server/incidents/timeline.ts
type TimelineEntryType = "declared" | "severity_changed" | "lead_changed" | "comms_owner_changed";  // features add theirs

// src/server/incidents/major.ts
isMajor(severity: Severity): boolean;
majorSinceFor(severity: Severity, current: Date | null, now: Date): Date | null;   // F07 reopen passes current = null

// src/server/incidents/service.ts
declareIncident(actor: CurrentUser, input: DeclareInput): Promise<IncidentView>;
changeSeverity(actor: CurrentUser, id: string, input: { severity: Severity; version: number }): Promise<IncidentView>;
assignLead(actor: CurrentUser, id: string, input: { leadId: string; version: number }): Promise<IncidentView>;
assignCommsOwner(actor: CurrentUser, id: string, input: { commsOwnerId: string | null; version: number }): Promise<IncidentView>;

// src/server/incidents/queries.ts
getIncident(id: string): Promise<{ incident: IncidentView; timeline: TimelineView[] } | null>;
listIncidents(): Promise<{ open: IncidentSummary[]; resolved: IncidentSummary[] }>;   // F09 adds a filters argument
```

Components (`src/components/`):

| File | Export |
|---|---|
| `badges.tsx` | `SeverityBadge`, `StatusBadge`, `PracticeBadge` |
| `member-picker.tsx` | `MemberPicker({ label, members, value, allowUnfilled, onChange })` |
| `timestamp.tsx` | `Timestamp({ value })`: local 24-hour time and relative age |
| `timeline/timeline.tsx`, `timeline/describe-entry.ts` | List; `describeEntry(entry): string`, extended by each feature |
| `incident/{header,roles,severity-dialog}.tsx` | S05 blocks 1 and 2 |

## Files

| Path | Change |
|---|---|
| `prisma/schema.prisma`, new migration | Incident, TimelineEntry, enums |
| `src/server/incidents/` | Above, plus `schemas.ts` (zod) |
| `src/app/api/incidents/route.ts`, `[id]/route.ts` | API, using `apiRoute` |
| `src/app/(app)/incidents/`, `new/`, `[id]/` | S03 (replaces placeholder), S04, S05 |
| `src/components/app-shell/` | Declare incident button |
| `tests/helpers/incidents.ts`, `e2e/helpers/incidents.ts` | `createTestIncident`, E2E declare helper |

## Order

Schema, wrapper, services, API, shared components, S04, S05, S03, E2E.

## Risks

| Risk | Response |
|---|---|
| A later feature writes incident data around the wrapper | Code review checks that Prisma writes to incident tables only happen inside `writeIncident` or `declareIncident` |
| Resolved list grows without limit | Accepted for one team; F09 adds search |
| No resolve exists until F07 | Tests set `status` and `resolvedAt` directly in the database |
