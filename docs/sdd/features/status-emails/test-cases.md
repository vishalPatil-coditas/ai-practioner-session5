# F06 Status emails: test cases

E2E links: [E2E-08, 13, 14](../../testing/e2e-plan.md#scenarios). Integration tests replace the mailer with a fake that can fail.

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F06-TC01 | REQ-22, AC1 | unit | Build the email; title contains line breaks | Subject and body as designed, with both links; one-line subject |
| F06-TC02 | REQ-22, AC1 | integration | Update on a real incident; subscribers include an admin, members, a viewer and the author | One sent row each, keyed `status:<updateId>:<userId>` |
| F06-TC03 | REQ-23, REQ-04, AC2, AC4 | integration | Post with an opted-out, a deactivated and a not-yet-accepted user; and with no subscribers | No row or email for them; the update posts |
| F06-TC04 | REQ-23, NFR-04, AC2, AC3 | integration | New user reads the setting; member and viewer turn it off and on; non-boolean; extra `userId`; no session | Default true; own setting saved; 422; another user unchanged; 401 |
| F06-TC05 | REQ-23, AC2, AC3 | e2e | Viewer and member use the Account toggle and reload; a save fails | Value persists; on failure the saved value returns with Retry |
| F06-TC06 | REQ-04, REQ-22, AC4 | integration | Send fails, user is deactivated, job runs | Row cancelled; not sent, retried or counted as unsent |
| F06-TC07 | REQ-23, AC5 | integration | Send fails, user turns emails off, job runs | Row cancelled; not sent |
| F06-TC08 | REQ-22, REQ-20, AC6 | integration | Mailer fails for everyone while posting | 201; update and timeline entry stored; rows unsent with 1 attempt |
| F06-TC09 | REQ-22, AC7, AC8 | integration | Mailer recovers; job runs twice | Each sent once on the first run; nothing on the second |
| F06-TC10 | REQ-22, AC7 | integration | One recipient keeps failing across several runs | Others sent; that row is tried once per run, attempts rise, stays unsent |
| F06-TC11 | REQ-22, AC8 | integration | Request sender and job run on the same rows at once; separately, a claim 2 minutes old | One send per row; the stale claim is taken over |
| F06-TC12 | REQ-37, AC9 | integration | Post on a practice incident | No rows, no email |
| F06-TC13 | REQ-37, AC9 | integration | An unsent row for a practice incident (inserted directly); job runs | Cancelled, not sent |
| F06-TC14 | REQ-22, AC11 | unit | Allow list unset, address, domain, mixed case, `@example.com.evil.test` | Unset allows all; only real matches pass; lookalike blocked |
| F06-TC15 | REQ-22, AC12 | integration | Run `npm run job` with one failing and one blocked row; then with no database | Summary with counts and oldest age, no addresses or text, exit 0; then non-zero exit |
| F06-TC16 | REQ-22, REQ-23, REQ-04, AC1, AC2, AC4, AC10 | e2e | E2E-08: one viewer opts out, one is deactivated, member posts | Button reads "Post and email subscribers"; subscriber gets one email with a working link; the others none |
| F06-TC17 | REQ-37, AC9, AC10 | e2e | E2E-13: post on a practice incident, run the job | Button reads "Post (no email: practice)"; no email in the mail catcher |
| F06-TC18 | REQ-22, REQ-04, AC4, AC6, AC7 | e2e | E2E-14: make sending fail, post, deactivate a subscriber, restore, run the job | Update shows at once; one email after the retry; none to the deactivated user |
