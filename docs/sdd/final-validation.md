# Final validation: production incident response

Checked on 2026-12-30 at commit `53cae01` (branch `feat/incident-workflow`, F01 to F09).

## Verdict: not ready for production

The app itself is complete: all nine features are built, and every automated test passes. It cannot be delivered yet because there is nowhere to run it. Three Must requirements depend on hosting that does not exist: HTTPS (NFR-05), separation from production systems (NFR-07), and backups (NFR-08). The code has also not been reviewed by a person or merged.

**Blockers**

1. No hosting, HTTPS, backups or deploy pipeline (T-07 to T-09, T-11).
2. Nothing runs `npm run job` on a schedule, so follow-up reminders and email retries would not be sent (T-06).
3. No email has been sent through Amazon SES, because there is no sending domain (T-07).
4. Pull requests #2, #3 and #4 are open with no human review.

## Coverage

All 37 functional requirements are built. Of the 8 non-functional ones, NFR-03, NFR-04 and NFR-06 are fully verified. "Verified" means that automated tests for it passed in this run.

| Requirement | Priority | Feature | Tests | Status |
|---|---|---|---|---|
| REQ-01 | Must | F01 | F01-TC01, 02, 03, 04, 05, 06, 07, 28, 29; E2E-01 | verified ¹ |
| REQ-02 | Must | F01 | F01-TC08, 09, 29, 30; E2E-01, 02 | verified |
| REQ-03 | Must | F01 | F01-TC10, 11, 12, 30; E2E-02 | verified ¹ |
| REQ-04 | Must | F01, F02, F06, F08 | F01-TC09, 13, 14, 15, 16, 31, 32; F02-TC28; F06-TC03, 06, 16, 18; F08-TC15, 26; E2E-03, 08, 11, 14 | verified |
| REQ-05 | Must | F01, F02, F04, F05, F07, F08 | F01-TC17, 18, 19, 33; F02-TC19, 20; F04-TC17, 19; F05-TC03; F07-TC09, 21; F08-TC19; E2E-09 | verified |
| REQ-06 | Must | F02 | F02-TC01, 02, 03, 17, 18, 25, 26; E2E-04 | verified |
| REQ-07 | Must | F02 | F02-TC04, 05; E2E-04 | verified |
| REQ-08 | Must | F02 | F02-TC05, 06, 22, 27; E2E-04 | verified |
| REQ-09 | Must | F02 | F02-TC05, 07; E2E-04 | verified |
| REQ-10 | Should | F02 | F02-TC08; E2E-04 | verified |
| REQ-11 | Must | F02 | F02-TC09, 10, 11, 22, 26; E2E-04 | verified |
| REQ-12 | Must | F04 | F04-TC01, 04, 05, 06, 18, 20; E2E-05 | verified |
| REQ-13 | Must | F04 | F04-TC02, 04, 05, 20; E2E-05 | verified |
| REQ-14 | Must | F04 | F04-TC07, 08, 09, 18, 20; E2E-05 | verified |
| REQ-15 | Must | F04 | F04-TC10, 11, 18, 20; E2E-05 | verified |
| REQ-16 | Must | F04 | F04-TC12, 13, 18, 20; E2E-05 | verified |
| REQ-17 | Must | F04 | F04-TC21; E2E-06 | built; the 2-minute check with a person is **not done** |
| REQ-18 | Must | F04 | F04-TC14, 15, 16, 18, 20; E2E-05 | verified |
| REQ-19 | Must | F02, F04, F05, F07, F08 | F02-TC12, 13, 14, 15, 26; F04-TC01, 02, 07, 09, 10, 12, 20; F05-TC01, 04; F07-TC03; F08-TC21; E2E-04, 05 | verified |
| REQ-20 | Must | F05, F06 | F05-TC01, 02, 03, 04, 05; F06-TC08; E2E-08, 14 | verified |
| REQ-21 | Must | F05, F07 | F05-TC06, 07, 08, 09; F07-TC02; E2E-08, 10 | verified |
| REQ-22 | Must | F06 | F06-TC01, 02, 06, 08, 09, 10, 11, 14, 15, 16, 18; E2E-08, 14 | verified ¹ ² |
| REQ-23 | Must | F06 | F06-TC03, 04, 05, 07, 16; E2E-08 | verified |
| REQ-24 | Should | F05, F07 | F05-TC11, 12, 13, 14, 15, 16, 17; F07-TC02, 06; E2E-12 | verified |
| REQ-25 | Must | F07 | F07-TC01, 04, 05, 09, 10, 11, 30; E2E-10 | verified |
| REQ-26 | Should | F07 | F07-TC05, 06, 07, 08, 11; E2E-10 | verified |
| REQ-27 | Must | F07 | F07-TC13, 14, 15, 16; E2E-10 | verified |
| REQ-28 | Must | F07 | F07-TC17, 18, 19; E2E-10 | verified |
| REQ-29 | Must | F08 | F08-TC01, 02, 03, 04, 26; E2E-11 | verified |
| REQ-30 | Must | F08 | F08-TC05, 06, 08; E2E-11 | verified |
| REQ-31 | Must | F08 | F08-TC04, 07, 08, 09; E2E-11 | verified |
| REQ-32 | Should | F08 | F08-TC12, 13, 14, 16, 17; E2E-11 | verified ¹ ² |
| REQ-33 | Could | F08 | F08-TC10, 11; E2E-11 | verified |
| REQ-34 | Should | F09 | F09-TC01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 12, 14; E2E-10 | verified |
| REQ-35 | Should | F07, F08 | F07-TC24, 25, 30; F08-TC18; E2E-10 | verified |
| REQ-36 | Should | F02, F05, F07, F08, F09 | F02-TC16; F05-TC06, 09; F07-TC26, 27; F08-TC23; F09-TC03, 14; E2E-13 | verified |
| REQ-37 | Should | F06, F08 | F06-TC12, 13, 17; F08-TC15; E2E-13 | verified |
| NFR-01 | Must | F03, F04, F05, F07, F08, F09 | F03-TC01, 02, 03, 04, 05, 06, 07, 08, 09; F04-TC21; F05-TC04, 05, 10; F07-TC28; F08-TC24; F09-TC11; E2E-06, 15 | built; tested with a few users, **30 users not tested** (T-12) |
| NFR-02 | Should | F09 | F09-TC13 | built, **not tested**: only index use is checked (T-12) |
| NFR-03 | Must | F02, F03, F04, F07, F08 | F02-TC23, 24; F03-TC09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25; F04-TC03, 04, 09, 12, 22; F07-TC12, 20; F08-TC06; E2E-07, 15 | verified |
| NFR-04 | Must | F01, F02, F04, F05, F06, F07, F08, F09 | F01-TC20, 21, 26, 27; F02-TC21; F04-TC17; F05-TC03, 08; F06-TC04; F07-TC22; F08-TC20; F09-TC12; E2E-09 | verified |
| NFR-05 | Must | F01 | F01-TC22, 23, 24, 25, 27, 30; E2E-02 | hashing and sign-in limit verified; **HTTPS planned** (T-08) |
| NFR-06 | Should | F04, F05, F07, F08 | F04-TC23; F05-TC18; F07-TC23; F08-TC22; E2E-04 | verified |
| NFR-07 | Must | – | – | **planned**: no hosting exists (T-07, T-08) |
| NFR-08 | Must | F07, F08 | F07-TC29; F08-TC25 | no delete paths, verified; **backups and redeploy planned** (T-08, T-11) |

¹ Checked with a local mail catcher. Sending through Amazon SES is not verified.
² The job was run by the tests. Nothing schedules it yet (T-06).

**IDs:** no ID is used without being defined. All 215 feature test cases and all 15 end-to-end scenarios are named by a test that passed.

## Architecture findings

The code follows the plan where checked:

- All planned API routes exist, and there are no Server Actions.
- Incidents are created by the declare service. Every later change goes through `writeIncident`, with its role check, row lock and revision.
- Nothing deletes incidents or their children.
- The migrations match `schema.prisma` (no drift).

Differences:

| # | Severity | Finding | Next action |
|---|---|---|---|
| 1 | Medium | The plan names Node.js 26, as does `.nvmrc`. Every test so far ran on Node.js 24.24 | Run the suite on 26 before building the image |
| 2 | Medium | The slow-request alarm in the [infrastructure plan](infra-plan.md#monitoring) needs request times in the logs. The app does not log them | Add in T-10 |
| 3 | Low | The infrastructure plan assumes a private repository on a paid GitHub plan. The repository is public | Decide on visibility, then update the plan. Public repositories get branch and environment rules without a paid plan |
| 4 | Low | A password reset request can return 422 or 429. The F01 design says it always returns 200 | Update the design, or accept |
| 5 | Low | `GET /api/me/overdue-updates` also returns `isPractice`, which the F05 design does not list | Update the design, or accept |

## Test results

Run on macOS with Node.js 24.24, PostgreSQL 18 and Mailpit.

| Command | Result |
|---|---|
| `npm ci` in a clean checkout | passed |
| `npm run typecheck`, `lint`, `format:check` | passed |
| `npm test`, split into three parts | 549 passed, 0 failed, 0 skipped |
| `npm run test:e2e`, including the production build | 99 passed, 0 failed, 0 skipped (Chromium; E2E-04, 05, 06 and 08 also on phone WebKit) |
| `prisma migrate diff` | no difference |
| `npm audit` | 4 high, 1 moderate. The high ones are all in the Prisma CLI's dependencies, which web requests do not reach. npm's fix is a major upgrade to Prisma 8 |

**Not verified:** Amazon SES, HTTPS, redeploys, backup restore, load with 100 accounts and 30 active users, the 2-minute catch-up with a person, the Docker Compose setup, and a conflict while a native drop-down is open.

## Risks and open questions

| Risk or question | Impact | Next action |
|---|---|---|
| Hosting not started (T-07 to T-10) | High: blocks delivery | Answer the hosting questions below, then start T-07 |
| No restore drill (T-11) | High: records could be lost without a proven way back | Do it on staging, before real incidents are recorded |
| No human code review | High: only automated reviews so far | Review #2, #3 and #4 in order |
| F01 or F02 released without #4 | High: they lack the request size limit and a password reset fix | Release all three together |
| No CI | Medium: a later change can break the app unnoticed | Build the `ci` workflow first; it needs no AWS account |
| No load test (T-12) | Medium: NFR-01 and NFR-02 are unproven at the target size | Run on staging at production size |
| Prisma CLI advisories | Low | Plan the Prisma 8 upgrade |
| A create retried after a lost response can add an item twice | Low: accepted in the F04 and F05 plans | None |

**Questions to answer**

| # | Question | Blocks |
|---|---|---|
| 1 | Which domain sends email? | T-07 |
| 2 | Which GitHub organisation and plan, and should the repository stay public? | T-09 |
| 3 | Who receives alarms and maintains the app? | T-10 |
| 4 | Do the team's production systems also run in AWS Mumbai? | Choice of region (ADR-04) |
| 5 | Which team tries it first, and how long do these steps take them today? | Measuring G1 to G4 |

**Unticked tasks:** T-01 (Docker Compose check only), T-06 (schedule only), T-07, T-08, T-09, T-10 (request times and alarms), T-11, T-12.

## Before delivery

1. Review and merge #2, #3 and #4, in that order.
2. Add the `ci` workflow, on Node.js 26 (part of T-09).
3. Answer questions 1 to 4.
4. Set up the AWS account, sending domain and SES access (T-07).
5. Build the infrastructure and deploy pipeline (T-08, T-09), then the job schedule (T-06), request times and alarms (T-10).
6. On staging, do the restore drill (T-11), load test (T-12) and [manual checks](testing/e2e-plan.md#environment-and-ci), including the 2-minute catch-up.
7. Run this validation again, then release to production.
