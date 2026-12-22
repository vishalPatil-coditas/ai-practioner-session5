# F07 Resolve and postmortem: build plan

[spec.md](spec.md), [design.md](design.md).

## Approach

Resolve and reopen are state changes through the F02 wrapper. The read-only rule lives in that wrapper (writes require an open incident unless they say otherwise), so earlier features are covered in one place. The postmortem stores only written sections; facts are queried on read. One read function feeds both S06 and the export.

## Files

| Path | Change |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/` | `Postmortem`, `PostmortemSection` |
| `src/server/incidents/` | Resolve and reopen, using F02's `writeIncident` with `requireOpen: false` for reopen |
| `src/server/postmortem/` | Read, section save, Markdown renderer |
| `src/app/api/incidents/[id]/resolve/`, `reopen/` | Route handlers |
| `src/app/api/incidents/[id]/postmortem/` (`sections/`, `export/`) | Route handlers |
| `src/app/(app)/incidents/[id]/` | Resolve and Reopen, read-only view, link |
| `src/app/(app)/incidents/[id]/postmortem/` | S06 |
| `src/components/` | Handle `incident_resolved` in the Editable field and composers |
| `tests/`, `e2e/` | Vitest and Playwright |

## Dependencies

| From | Needs |
|---|---|
| F01 | Session, role, `Origin`, error shape, validation |
| F02 | Domain wrapper, incident fields, timeline, badges, S05 header |
| F03 | Revision route, polling, Editable field, kept drafts |
| F04 | Attempts, actions, free-text component |
| F05 | Status updates; status page and overdue route read `status` and `resolvedAt` |

F02's wrapper already locks the incident row, requires an open incident by default and allows a write with no timeline entry (section saves). F07 adds no guard of its own.

## Order

Schema, resolve, reopen, refusal tests on earlier writes, read, section save, export, S05, S06, E2E.

## Risks

| Risk | Mitigation |
|---|---|
| A write commits just after a resolve | Lock the incident row before checking status; concurrency test |
| A later route forgets the rule | Open-only is the wrapper's default; table-driven test over every write route |
| User text breaks the exported Markdown or carries HTML | Escape in one renderer, unit tested; strip the filename |
| Long timelines slow S06 | One query per list using existing indexes; lists collapsed |
