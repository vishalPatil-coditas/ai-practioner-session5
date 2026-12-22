# F06 Status emails: build plan

[Spec](spec.md) · [Design](design.md)

## Approach

An outbox written in the same transaction as the update, one sending function used by both the request and the job, and F01's mailer underneath. The queue and send functions take a kind and dedupe key so F08 can add reminders.

## Files affected

| Area | Files |
|---|---|
| Schema | `prisma/schema.prisma`, one additive migration |
| Mail | `src/server/mail/`: `outbox.ts`, `send.ts`, status email text, allow list in F01's mailer |
| Services | F05's post service (queue step) |
| Job | `src/jobs/run.ts`; `package.json` script `job` (run with `tsx`, a new dependency) |
| API | `src/app/api/me/preferences/` |
| Pages | S10 `/account`; S05 composer label |
| Config | `.env.example` (`EMAIL_ALLOWLIST`), `README.md` (running the job), `compose.yaml` and CI (mail failure switch) |
| Tests | `tests/mail/`, `tests/jobs/`, `e2e/status-emails.spec.ts` |

## Dependencies

- F01: mailer interface (SMTP and SES), app address, `/account`, user active and invite-accepted state.
- F05: post service and composer.
- Outside the feature: T-07 (SES production access), T-08 and T-09 (schedule and job task).

Completes the app side of T-06.

## Order

1. Schema and migration.
2. Preferences route and toggle.
3. Allow list, queue, sender.
4. Hook into posting; button label.
5. Job.
6. E2E.

## E2E scenarios

Becomes passable: E2E-08, E2E-13 (no status email), E2E-14.

E2E-14 runs alone and needs sending to fail while the app runs: use the mail catcher's failure injection (Mailpit chaos, enabled with `MP_ENABLE_CHAOS`; confirm in the pinned version), else stop its container. The test runs the job with `npm run job`.

## Risks

| Risk | Mitigation |
|---|---|
| Job cannot import the app's server code outside Next.js (path alias, server-only modules) | Run it in CI from the start; T-08's image must include the job entry point and what it runs with |
| SES sandbox or send-rate limit | T-07 early; rows are sent one at a time and failures retried |
| Request process stops before the first send | Rows are already stored; the job sends them |
| Staging emails real people | `EMAIL_ALLOWLIST` set in staging |
