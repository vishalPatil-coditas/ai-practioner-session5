# F04 Current picture: test cases

E2E links: [E2E-03, 04, 05, 06, 07, 09, 15](../../testing/e2e-plan.md#scenarios).

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F04-TC01 | REQ-12, REQ-19, AC1, AC12 | integration | Member patches impact with the current version | 200; text stored, `impactVersion` and `revision` rise, `impact_changed` entry with old, new, author, time |
| F04-TC02 | REQ-13, REQ-19, AC2, AC12 | integration | The same for understanding | As TC01 for understanding; `impactVersion` unchanged |
| F04-TC03 | NFR-03, AC3 | integration | Two members patch impact with the same version, concurrently | One 200; the other 409 `conflict` with `current`; one timeline entry |
| F04-TC04 | NFR-03, REQ-12, REQ-13, AC3 | integration | Impact saved, then understanding saved with its own unchanged version | Both succeed |
| F04-TC05 | REQ-12, REQ-13, AC1, AC2 | unit | Text of 0, 5000 and 5001 characters; padded with spaces | 0 and 5000 accepted, 5001 refused, value trimmed |
| F04-TC06 | REQ-12, AC1, AC12 | integration | Patch impact with the stored text | 200; version and timeline unchanged |
| F04-TC07 | REQ-14, REQ-19, AC4, AC12 | integration | Member adds attempts with each of the three outcomes | 201; listed with author and time; `attempt_added` entries |
| F04-TC08 | REQ-14, AC4 | integration | Empty description, 501 characters, outcome `maybe` | 422; nothing stored |
| F04-TC09 | REQ-14, REQ-19, NFR-03, AC5, AC12 | integration | Outcome changed with the current version, then again with the old one | 200 with `attempt_outcome_changed`; then 409 with the newer outcome |
| F04-TC10 | REQ-15, REQ-19, AC6, AC12 | integration | Member adds an action owned by a member, and one owned by an admin | 201; status `todo`; `action_added` entries |
| F04-TC11 | REQ-15, AC7 | integration | No owner; owner is a viewer, a deactivated user, an unknown ID | 422 on `ownerId`; nothing stored |
| F04-TC12 | REQ-16, REQ-19, NFR-03, AC8, AC12 | integration | Status goes to in progress, done, back to to do; then a stale version | Each stored with `action_status_changed`; stale one 409 with the newer value |
| F04-TC13 | REQ-16, AC8 | integration | PATCH an action or attempt through another incident's URL; owner since deactivated | 404 for the wrong incident; status change on the deactivated owner's action succeeds |
| F04-TC14 | REQ-18, AC10 | integration | Member posts a note, and a bare `https` address | 201; `note` and `link` entries with author and time; `revision` rises |
| F04-TC15 | REQ-18, AC11 | unit | `http`, `https`, `javascript:`, `data:`, `ftp://` inputs, alone and inside a sentence; `<script>` text; "error:timeout" | Only `http`/`https` become links; bare unsafe addresses refused; "error:timeout" is a note; markup is escaped |
| F04-TC16 | REQ-18, AC10 | integration | Empty or 5001-character note | 422; nothing stored |
| F04-TC17 | REQ-05, NFR-04, AC13 | integration | Viewer, then no session, calls each write in the API table | 403, then 401; nothing changes |
| F04-TC18 | REQ-12, REQ-14, REQ-15, REQ-16, REQ-18, AC14 | integration | Incident status set to resolved in the database; a member calls each write | 409 `incident_resolved`; nothing changes |
| F04-TC19 | REQ-05, AC13, AC14 | e2e | Viewer opens an open incident; member opens a resolved one (seeded) | No forms, Edit buttons or enabled selects; empty lists say "None recorded" |
| F04-TC20 | REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-18, REQ-19, AC1, AC2, AC4, AC6, AC8, AC10, AC11 | e2e | E2E-05: record impact, understanding, a fix, an action, a note and a link | All listed with author and time and on the timeline; the link opens |
| F04-TC21 | REQ-17, NFR-01, AC9 | e2e | E2E-06: viewer opens a filled incident (desktop and phone); member changes impact and an action | Impact, understanding, roles and open actions with owners visible without clicking; done actions collapsed; changes appear within 30 seconds |
| F04-TC22 | NFR-03, AC3, AC8 | e2e | E2E-07: two members save different impact text, then different action statuses | Warning with the newer value; typed text kept; Save mine, Discard mine, Use mine, Keep theirs work |
| F04-TC23 | NFR-06, AC15 | e2e | Member visits the declare form and each free-text entry on the incident | The warning shows at each, also while typing and when invalid |
