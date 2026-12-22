# F08 Follow-ups: build plan

[spec.md](spec.md), [design.md](design.md).

## Approach

A `FollowUp` table under the postmortem, written through the F02 wrapper. One pure function decides state, overdue and on-time share from dates and the team time zone, used by the list, S06 and the export. Reminder queuing is one more step in the F06 job; sending and retries stay with the F06 outbox.

## Files

| Path | Change |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/` | `FollowUp` |
| `src/server/followups/` | Add, complete, list, date rules, reminder queuing |
| `src/server/postmortem/` | Follow-ups in the read and the export |
| `src/jobs/run.ts`, `src/server/mail/` | Call the queuing step before sending; reminder template; done check before send |
| `src/app/api/incidents/[id]/postmortem/follow-ups/` | `POST`, `[followUpId]` `PATCH` |
| `src/app/api/follow-ups/` | `GET` |
| `src/app/(app)/follow-ups/` | S07 |
| `src/app/(app)/incidents/[id]/postmortem/`, `src/components/` | Follow-ups block |
| `tests/`, `e2e/` | Vitest and Playwright |

## Dependencies

| From | Needs |
|---|---|
| F01 | Users, roles, mail catcher and SES mailer, top bar (`nav-items.ts`; F08 adds the Follow-ups link) |
| F02 | Wrapper, member picker, timeline, practice badge |
| F03, F04 | Polling, kept drafts, free-text component |
| F06 | Outbox with dedupe key, job entry point, recipient and practice checks, retries |
| F07 | Postmortem, read, export, wrapper writes on resolved incidents |

The F06 outbox must let a new email kind supply its own content and a "still wanted" check before each send.

## Order

Schema, date rules, add and complete, list, export and S06, S07, reminders, E2E.

## Risks

| Risk | Mitigation |
|---|---|
| Off-by-one days from server time (UTC) | Store a date, compute "today" in `TEAM_TIME_ZONE` with an injected clock; test at midnight and DST |
| Duplicate reminders from overlapping job runs | Insert against the unique key and skip conflicts |
| Retry delivers the "due" email a day late | Accepted; it still states the due date |
| On-time share skewed by other tests | E2E-11 runs alone on a fresh database |
