# F05 Status updates: build plan

[Spec](spec.md) · [Design](design.md)

## Approach

Posting is one more append-only write through F02's wrapper. The status page and the overdue prompt are read-only queries. The overdue rule is a pure function of server time.

## Files affected

| Area | Files |
|---|---|
| Schema | `prisma/schema.prisma`, one additive migration |
| Services | `src/server/status/`: `post-update.ts`, `status-page.ts`, `overdue.ts` |
| API | `src/app/api/incidents/[id]/status-updates/`, `src/app/api/status/`, `src/app/api/me/overdue-updates/` |
| Pages | S05 block 6; `src/app/(app)/status/page.tsx`; signed-in layout |
| Components | `src/components/`: status composer and list, status card, overdue banner |
| Tests | `tests/status/`, `e2e/status-updates.spec.ts` |

## Dependencies

- F01: app shell, session and role checks, `/status` placeholder.
- F02: wrapper, badges, `majorSince`, `leadId`, `commsOwnerId`.
- F03: refetch, freshness indicator, drafts, sign-in return.
- F04: `FreeTextArea`, link rendering, S05 side column.

F06 adds email queuing inside the post transaction, so keep that function open to one more step.

## Order

1. Schema and migration.
2. Post service and route.
3. S05 block 6.
4. Status query, route and page.
5. Overdue rule, route and banner.
6. E2E.

## E2E scenarios

Becomes passable: E2E-12, E2E-15 (typed update), the status-update and Status page parts of E2E-08 and E2E-13. E2E-09 grows. The Resolved list of E2E-10 is complete once F07 can resolve.

## Risks

| Risk | Mitigation |
|---|---|
| `majorSince` not maintained as assumed, so prompts are early or late | F05-TC15 exercises it through F02's severity change |
| Retry after a lost response posts twice (and, after F06, emails twice) | Accepted; the refetched list shows the first one before the user retries |
| The banner adds a request per open page | Small indexed query; include it in the load test (T-12) |
| Browser clock wrong | The server decides what is overdue |
