# F05 Status updates: test cases

E2E links: [E2E-08, 09, 10, 12, 13, 15](../../testing/e2e-plan.md#scenarios).

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F05-TC01 | REQ-20, REQ-19, AC1, AC2 | integration | Member posts two updates on an open incident | 201 each; listed newest first with author and time; a `status_update_posted` entry each; `revision` rises |
| F05-TC02 | REQ-20, AC3 | integration | Bodies of 0, spaces only, 1, 5000 and 5001 characters | 1 and 5000 accepted; others 422, nothing stored |
| F05-TC03 | REQ-05, NFR-04, REQ-20, AC4 | integration | Viewer, then no session, then a member on a resolved incident posts; unknown incident | 403, 401, 409 `incident_resolved`, 404; nothing stored |
| F05-TC04 | REQ-20, REQ-19, NFR-01, AC1, AC2 | e2e | Member posts while a second user has the incident open | Both see it with author, time and timeline entry within 30 seconds |
| F05-TC05 | NFR-01, REQ-20, AC3 | e2e | E2E-15: type an update, go offline, submit; reconnect and retry; repeat with the session expired | Banner and Retry; text kept, also through sign-in; posted once |
| F05-TC06 | REQ-21, REQ-36, AC5 | integration | Open incidents: real with two updates, practice with none | Both returned, SEV1 first; only the latest update; null for none; `isPractice` set |
| F05-TC07 | REQ-21, AC6 | integration | Incidents resolved just under and just over 168 hours ago | The first is in `resolved`, the second is absent |
| F05-TC08 | REQ-21, NFR-04, AC7 | integration | `GET /api/status` as viewer, member and with no session | 200, 200, 401 with no incident data |
| F05-TC09 | REQ-21, REQ-36, AC5, AC7 | e2e | Viewer opens Status on desktop and phone | Title, severity, latest update, practice badge, "No status update yet"; no edit controls; links open the incident |
| F05-TC10 | NFR-01, AC8 | e2e | Status is open while a member posts; then polling fails | New update appears within 30 seconds; then "Not updating" |
| F05-TC11 | REQ-24, AC9 | unit | SEV1 and SEV2, no update, `majorSince` 29:59 and 30:00 ago | Not overdue; overdue |
| F05-TC12 | REQ-24, AC9 | unit | Last update after `majorSince`; `majorSince` after last update | The later time counts in both |
| F05-TC13 | REQ-24, AC9, AC12 | unit | SEV3, and a resolved SEV1, both long without an update | Never overdue |
| F05-TC14 | REQ-24, AC10 | integration | Overdue incident; ask as lead, communications owner, one person with both, another member, a viewer named lead, no session | Lead and owner get it; one item for both roles; others empty; 401 |
| F05-TC15 | REQ-24, AC9, AC10 | integration | Through F02's PATCH: SEV1 to SEV2 while overdue; then change the lead | Still overdue with the same `dueSince`; the new lead gets it, the old one does not |
| F05-TC16 | REQ-24, AC12 | integration | Overdue incident: post an update; separately lower to SEV3; separately set resolved | No item in each case |
| F05-TC17 | REQ-24, AC10, AC11, AC12 | e2e | E2E-12: back-date a SEV1 by 30 minutes; lead and owner visit other screens, follow the prompt and post | Prompt everywhere for them only; composer in view and focused, also from the same incident; prompt clears |
| F05-TC18 | NFR-06, AC13 | e2e | Member looks at the composer | The secrets warning shows |
