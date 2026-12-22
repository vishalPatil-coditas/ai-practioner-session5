# F08 Follow-ups: test cases

Related: [E2E-11, E2E-13 (follow-ups), E2E-09](../../testing/e2e-plan.md). Criteria: [spec.md](spec.md).

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F08-TC01 | REQ-29; AC1 | integration | Member adds a valid follow-up | 201; listed in the postmortem read and `/api/follow-ups` as open |
| F08-TC02 | REQ-29; AC2, AC17 | integration | Missing or blank description, owner or date; `2027-02-31`; description of 500 and 501 characters | 500 saved; the rest 422 naming the field; nothing stored |
| F08-TC03 | REQ-29; AC3 | integration | Owner is a viewer, deactivated or unknown; then an admin | First three 422; admin accepted |
| F08-TC04 | REQ-29, REQ-31; AC4 | integration | Due date last month | Saved, state overdue |
| F08-TC05 | REQ-30; AC5 | integration | A member who is not the owner marks it done | `completedAt` and completer recorded; state done |
| F08-TC06 | REQ-30, NFR-03; AC6 | integration | Two members mark it done; then again with the new version; `done: false` | First wins; 409 with current twice; date unchanged; 422 |
| F08-TC07 | REQ-31; AC7 | integration | Follow-ups on several incidents, resolved and reopened | All listed with incident, owner, date, state, in the stated order |
| F08-TC08 | REQ-30, REQ-31; AC7 | e2e | Mark done from an S07 row | Row shows Done with the date; follow-up link opens the postmortem |
| F08-TC09 | REQ-31; AC8 | unit | Due yesterday, today, tomorrow at 23:59 and 00:00 team time, with UTC on a different day, and across a DST change | Only dates before the team's today are overdue |
| F08-TC10 | REQ-33; AC9 | unit | Past due: done early, done on the day, done late, open; plus due today or later, and practice ones | 2 of 4, 50%; others excluded |
| F08-TC11 | REQ-33; AC9 | unit | Nothing past due; 2 of 3 on time | No percentage, explaining text; 67% |
| F08-TC12 | REQ-32; AC10 | integration | Job run repeatedly on the due date, the day after and the day after that | One `due`, then one `late`, then none |
| F08-TC13 | REQ-32; AC10 | integration | Follow-ups due later, or two or more days ago; two job runs at once on a due one | No email for the first; exactly one for the due one |
| F08-TC14 | REQ-32; AC11 | integration | Done before the job; done after queuing while sending fails | Nothing queued; queued one cancelled, never sent |
| F08-TC15 | REQ-37, REQ-04; AC12 | integration | Practice incident; owner deactivated before queuing and between queuing and send | No email; queued one marked cancelled |
| F08-TC16 | REQ-32; AC10, AC12 | integration | Owner has status emails off, or is now a viewer | Reminder sent |
| F08-TC17 | REQ-32; AC13 | integration | Mail fails, then recovers; job runs again | Save unaffected; one email with due date, incident title and postmortem link |
| F08-TC18 | REQ-35; AC14, AC17 | unit | Export with open, overdue, done follow-ups and Markdown or HTML in text; and with none | All listed, escaped; "None recorded" |
| F08-TC19 | REQ-05; AC15 | integration | Viewer adds, completes and reads | Writes 403, nothing changes; reads 200 |
| F08-TC20 | NFR-04; AC15 | integration | All routes without a session; write with a foreign `Origin`; follow-up id under the wrong incident | 401 with no data; 403; 404 |
| F08-TC21 | REQ-19; AC16 | integration | Add and complete on a resolved, then reopened, incident | Accepted; `follow_up_added` and `follow_up_done` entries; `revision` rises |
| F08-TC22 | NFR-06; AC17 | e2e | Type HTML in the description | Warning shown; displayed literally |
| F08-TC23 | REQ-36; AC18 | e2e | Practice follow-up on S06 and S07 (E2E-13) | Practice badge shown; no reminder in the mail catcher |
| F08-TC24 | NFR-01; AC19 | e2e | One member types a follow-up while another completes one | Change appears within 30 s on S06 and S07; typed text stays |
| F08-TC25 | NFR-08; AC20 | integration | DELETE on the follow-up routes | 405; record remains |
| F08-TC26 | REQ-29 to 33, REQ-04; AC2, AC4, AC9, AC10, AC12 | e2e | E2E-11 | As E2E-11 |
