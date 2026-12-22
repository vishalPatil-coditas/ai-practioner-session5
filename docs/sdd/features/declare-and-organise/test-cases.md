# F02 Declare and organise: test cases

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F02-TC01 | REQ-06, AC1 | integration | Member posts only title and severity | 201; open, not practice, revision 1 |
| F02-TC02 | REQ-06, AC2 | integration | Title empty, spaces only, 151 characters; severity missing or `SEV4` | 422 with field; no incident or entry |
| F02-TC03 | REQ-06, AC2 | integration | Title of 1 and of 150 characters with surrounding spaces | Created, trimmed |
| F02-TC04 | REQ-07, AC3 | integration | Declare without and with `leadId` | Declarer is lead; named member is lead |
| F02-TC05 | REQ-07, REQ-08, REQ-09, AC6 | integration | Viewer, deactivated, unaccepted or unknown user as lead or owner, at declare and by PATCH | 422; unchanged |
| F02-TC06 | REQ-08, AC4 | integration | PATCH `leadId` with current version | New lead; `leadVersion` and revision rise |
| F02-TC07 | REQ-09, AC5 | integration | Set owner to another member, then the lead, then null | Each saved |
| F02-TC08 | REQ-10, AC7 | e2e | Open incident before and after assigning an owner | Message shown, then gone |
| F02-TC09 | REQ-11, AC8 | e2e | Open Change severity, cancel; open again and confirm SEV1 | Cancel saves nothing; confirm shows SEV1; dialog names the 30-minute rule |
| F02-TC10 | REQ-11, AC9 | unit | `majorSinceFor` for SEV3 to SEV1, SEV1 to SEV2, SEV2 to SEV3, reopen | Set now; kept; null; now |
| F02-TC11 | REQ-11, AC9 | integration | Declare SEV1; declare SEV3 then raise; then lower to SEV3 | `majorSince` at declaration; at raise; cleared |
| F02-TC12 | REQ-19, AC10 | integration | Declare, then change severity, lead and owner | Four entries with type, old and new, author, time; newest first |
| F02-TC13 | REQ-19, AC10 | integration | Change callback fails after updating the incident | Nothing changed: no entry, same revision |
| F02-TC14 | REQ-19, AC10 | integration | PATCH with the current value | 200; no entry; version and revision unchanged |
| F02-TC15 | REQ-19, AC10 | unit | `describeEntry` for the four types, including unfilled owner | Text as in [design.md](design.md#timeline-entries-added-here) |
| F02-TC16 | REQ-36, AC11 | e2e | Declare a practice incident | Badge on S05 and in the list |
| F02-TC17 | REQ-06, AC12 | integration | List with open and resolved incidents | Each in its list, newest first |
| F02-TC18 | REQ-06, AC12 | e2e | Member and viewer open Incidents with none open | Empty message; Declare offered to the member only |
| F02-TC19 | REQ-05, AC13 | integration | Viewer calls POST and PATCH | 403; nothing changes |
| F02-TC20 | REQ-05, AC13 | e2e | Viewer opens S03, S05, `/incidents/new` (E2E-09) | No edit controls or Declare; `new` redirects |
| F02-TC21 | NFR-04, AC14 | integration | Signed out calls all four routes | 401; no data |
| F02-TC22 | REQ-08, REQ-11, AC15 | integration | PATCH each field on a resolved incident, with a right and a stale version | 409 `incident_resolved` |
| F02-TC23 | NFR-03, AC16 | integration | Two PATCHes of one field with the same version, concurrently | One 200; one 409 `conflict` with `current`; one entry |
| F02-TC24 | NFR-03, AC16 | integration | Severity and lead changed concurrently, each with its version | Both succeed; revision rises by 2 |
| F02-TC25 | REQ-06, AC1 | integration | Get or PATCH an unknown ID | 404 |
| F02-TC26 | REQ-06 to REQ-11, REQ-19, AC1, AC3, AC4, AC5, AC7, AC8, AC10 | e2e | E2E-04 without the secrets-warning step (added with F04) | Passes as in the plan |
| F02-TC27 | REQ-08, AC4 | integration | PATCH body with two fields, none, or an unknown field | 422 |
| F02-TC28 | REQ-04, AC6 | e2e | E2E-03 with the member changing severity as the "save" | Refused after deactivation; earlier entry keeps their name |
