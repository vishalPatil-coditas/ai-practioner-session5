# F04 Current picture: build plan

[Spec](spec.md) · [Design](design.md)

## Approach

Extend F02's domain wrapper and S05 page, and reuse F03's Editable field, conflict handling and drafts. No new mechanism apart from `FreeTextArea`.

## Files affected

| Area | Files |
|---|---|
| Schema | `prisma/schema.prisma`, one additive migration |
| Services | `src/server/incidents/`: impact and understanding (extends F02's update), `attempts.ts`, `actions.ts`, `notes.ts`, new timeline types |
| API | `src/app/api/incidents/[id]/{attempts,actions,notes}/`, F02's `[id]/route.ts` |
| Pages | S05 under `src/app/(app)/incidents/[id]/`; title input on S04 |
| Components | `src/components/`: `free-text-area.tsx`, actions, attempts and note composer blocks, linkified text; F02's timeline entry, F03's Editable field |
| Tests | `tests/incidents/`, `e2e/current-picture.spec.ts` |

## Dependencies

- F01: session, role and `Origin` checks, error shape, zod.
- F02: `Incident`, `TimelineEntry`, wrapper, member picker, S05.
- F03: revision refetch, Editable field, drop-down conflict, drafts.

Completes the free-text half of T-05.

## Order

1. Schema and migration.
2. Services and API: impact and understanding, attempts, actions, notes.
3. `FreeTextArea`.
4. S05 blocks, composer, timeline rendering, layout.
5. E2E.

## E2E scenarios

Becomes passable: E2E-05, E2E-06, E2E-07 (impact part), the secrets-warning step of E2E-04, the note step of E2E-03. E2E-09 and E2E-15 grow with these writes.

The timed 2-minute check for REQ-17 is a [manual staging check](../../testing/e2e-plan.md#environment-and-ci).

## Risks

| Risk | Mitigation |
|---|---|
| F02's wrapper or F03's components differ from what is assumed here | Read their built code first; adapt F04, not the shared behaviour |
| Refetch moves focus or overwrites an open editor or add form | F03 pattern; covered by E2E |
| S05 grows heavy on a long incident | Indexed queries; load test T-12 |
| Retry after a lost response adds a note or fix twice | Accepted; the refetched list shows it before the user retries |
