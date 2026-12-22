# E2E test plan: production incident response

Sources: [requirements.md](../requirements.md), [plan.md](../plan.md), [design.md](../design.md), [infra-plan.md](../infra-plan.md).

## Approach

| Item | Choice |
|---|---|
| Tool | Playwright with TypeScript |
| Under test | A production build of the app (`next build`, `next start`) |
| Real | App, API, PostgreSQL, Better Auth, email outbox, scheduled job |
| Replaced | Amazon SES, by the mail catcher behind the mailer interface; emails and their links are read from it |
| Time | No waiting for real deadlines: tests back-date `majorSince` and due dates in the database. The team time zone is fixed in test configuration |
| Browsers | All scenarios on desktop Chromium; E2E-04, 05, 06 and 08 also on a phone viewport in WebKit |
| Several users | One browser context per user in the same test |

## Scenarios

| ID | Covers | Journey | Steps | Expected result | Priority |
|---|---|---|---|---|---|
| E2E-01 | REQ-01, REQ-02 | Invite to first sign-in | Admin invites a member and a viewer; each opens the emailed link, sets a password and signs in; one link is opened again | Each account has its role; member lands on Incidents, viewer on Status; the used link is refused | Must |
| E2E-02 | REQ-02, REQ-03, NFR-05 | Lost password and failed sign-ins | Try a wrong password and an unknown email; reset by email; reuse the link; fail sign-in repeatedly | Same message for both failures; new password works; link works once; "Too many attempts" appears | Must |
| E2E-03 | REQ-04 | Access removed during a session | A second user saves something; an admin deactivates them; they save again, then try to sign in. At M1 they are an admin and the save is an invite; from M2 a member changes severity, and adds a note once F04 exists | The later save and sign-in are refused; earlier entries keep their name | Must |
| E2E-04 | REQ-06, REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-19, NFR-06 | Declare and organise | Declare SEV3 with title and severity only; check the unfilled role; assign communications owner; change lead; raise to SEV1 | Declarer is first lead; unfilled role is called out until assigned; each change is on the timeline with who and when; free-text fields show the secrets warning | Must |
| E2E-05 | REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-18, REQ-19 | Record the investigation | Save impact and understanding; add an attempted fix and change its outcome; add an action and move it to done; add a note and a link | All listed with author and time, on the timeline; the link opens | Must |
| E2E-06 | REQ-17, NFR-01 | Someone catches up and watches | Viewer opens a filled incident; member changes impact, an action and severity | Impact, understanding, roles and open actions with owners are visible without opening anything; changes appear within 30 seconds without reload | Must |
| E2E-07 | NFR-03 | Two people edit at once | Two members open the same incident and save different impact text, then different severities | Second saver is warned, sees the newer value and keeps their own; Save mine and Discard mine, Use mine and Keep theirs behave as designed | Must |
| E2E-08 | REQ-04, REQ-20, REQ-21, REQ-22, REQ-23 | Keep people informed | One viewer turns emails off and another is deactivated; member posts an update; viewers open Status | Update listed with author and time; Status shows title, severity and latest update; subscriber gets one email with a working link; the opted-out and deactivated users get none | Must |
| E2E-09 | REQ-05, NFR-04 | Read-only and signed-out access | Viewer browses every screen, then calls each write API directly; a signed-out client calls the read APIs and pages | No edit controls; writes return 403 and nothing changes; signed-out requests get 401 or the sign-in page and no incident data | Must |
| E2E-10 | REQ-21, REQ-25, REQ-26, REQ-27, REQ-28, REQ-34, REQ-35 | Resolve and write up | Resolve a filled incident; edit the postmortem; export; search the list; reopen and resolve again | Time recorded and incident leaves the open list, shows resolved on Status; draft holds all facts and empty sections; export matches; written text survives reopening | Must |
| E2E-11 | REQ-04, REQ-29, REQ-30, REQ-31, REQ-32, REQ-33 | Follow through | Save a follow-up without owner or due date; add ones due today, yesterday and later, and one due today whose owner is then deactivated; run the job twice; mark one done | Incomplete one refused; list marks overdue; one reminder on the due date and one the day after, none repeated; none to the deactivated owner; completion date and on-time share are correct | Must |
| E2E-12 | REQ-24 | Overdue major update | Back-date a SEV1 by 30 minutes; lead and communications owner visit other screens; post the update | Both see the prompt everywhere, others do not; it opens the composer; it clears after posting | Should |
| E2E-13 | REQ-36, REQ-37 | Practice run | Declare practice; post an update; resolve; add a follow-up due today; run the job; export | Practice badge on every screen and in the export; no status or follow-up email; button says no email | Should |
| E2E-14 | REQ-04, REQ-20, REQ-22 | Email service down | Make sending fail; post an update; deactivate one subscriber; restore sending; run the job | Update saves and shows; the email arrives once after the retry; the deactivated subscriber gets none | Must |
| E2E-15 | NFR-01, NFR-03 | Connection lost or session ended | Type an update; go offline and submit; reconnect and retry. Repeat with the session expired | "Not updating" banner and Retry; typed text is kept, including through sign-in | Must |

## Test data

- Start each run on a new database: apply all migrations and seed one admin.
- Each test creates its own users, incidents and recipient addresses with unique names, through a shared helper. Assert only on its own records, since Status and Follow-ups show everything.
- Sign in once per role and reuse the saved session, except in E2E-01 to 03.
- E2E-02 sends its own `X-Forwarded-For` address so rate limiting does not block other tests.
- E2E-11 and E2E-14 run alone, after the rest: the on-time share and a broken mail service affect everyone. E2E-11 also needs no other follow-ups, so it runs on a freshly reset database.
- Nothing is cleaned up per test (the app deletes nothing); the database is dropped after the run.

## Environment and CI

| Where | When | Runs |
|---|---|---|
| Local | During development | Any scenario, against Docker Compose PostgreSQL and mail catcher |
| `ci` | Pull request | All scenarios; a failure blocks merge. Keep the trace and screenshots of failures |
| Staging | After `release-staging` | The deploy smoke test from [infra-plan.md](../infra-plan.md#cicd) |
| Staging, by hand | Before the first production release, and after sign-in, email or infrastructure changes | Checks below |

Manual staging checks:
- Invite and status emails arrive through SES at an allow-listed address.
- The app is served over HTTPS and records survive a redeploy (NFR-05, NFR-08).
- A person who has not followed a practice incident states impact, understanding and owners within 2 minutes (REQ-17).

CI retries a failed test once and reports it as flaky. A test that stays flaky gets fixed, not skipped.

## Entry and exit criteria

| | Criteria |
|---|---|
| Entry | The feature's unit and integration tests pass, and the app builds and starts with all migrations applied |
| Exit (per milestone) | Every Must scenario for the delivered features passes; Should failures are recorded and accepted |
| Exit (first release) | All Must scenarios pass, the manual staging checks are done, and no open high-severity defect |

| Milestone | Scenarios |
|---|---|
| M1 | E2E-01, 02, 03 |
| M2 | E2E-04, 05, 06, 07, 09, 15 |
| M3 | E2E-08, 12, 14; E2E-13 (status updates) |
| M4 | E2E-10, 11; rest of E2E-13 |
| M5 | Search and export steps of E2E-10 |

E2E-09 and E2E-15 grow as later milestones add screens and write APIs.

## Not covered

| ID | Why | Checked by |
|---|---|---|
| NFR-02 | Needs load, not a journey | Load test (T-12) |
| NFR-05 (password hashing) | Not visible to a user | Integration test on the stored record |
| NFR-07 | A property of the infrastructure | Terraform and account review (T-07, T-08) |
| NFR-08 (backups, no delete jobs) | Cannot be shown by a test run | Restore drill (T-11); code review |

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | How many failed sign-ins trigger the limit? | Set in T-03; the test reads the same setting |
| 2 | Which browsers and phones does the team use? | Chromium and phone WebKit |
| 3 | Can a follow-up be given a past due date? | Yes ([follow-ups spec](../features/follow-ups/spec.md)), so E2E-11 creates the past one through the app |
