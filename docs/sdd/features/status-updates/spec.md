# F05 Status updates: spec

**Covers:** REQ-20, REQ-21, REQ-24. Adds the timeline entry for a posted update (REQ-19). **Depends on:** F04.

## Behaviour

- Members post status updates on an open incident.
- A read-only status page lists open and recently resolved incidents with their latest update.
- The lead and communications owner of a major incident are prompted when its update is overdue.

## Acceptance criteria

| # | Criterion | IDs |
|---|---|---|
| AC1 | A member posts an update on an open incident; it is listed newest first with author and time | REQ-20 |
| AC2 | Posting adds a timeline entry, and others viewing the incident see both without reloading | REQ-19, NFR-01 |
| AC3 | An empty or too long update is refused; typed text survives an error, a lost connection and signing in again | REQ-20, NFR-01 |
| AC4 | A viewer or signed-out client cannot post, and a resolved incident accepts no update | REQ-05, NFR-04, REQ-20 |
| AC5 | The status page shows every open incident with title, severity and latest update, or "No status update yet"; practice incidents carry the badge | REQ-21, REQ-36 |
| AC6 | Incidents resolved in the last 7 days show as resolved; older ones are not listed | REQ-21 |
| AC7 | Any signed-in user, viewers included, can read the status page; it has no editing; a signed-out request gets no data | REQ-21, NFR-04 |
| AC8 | The status page stays current without reloading and shows the freshness indicator | NFR-01 |
| AC9 | An open SEV1 or SEV2 is overdue once 30 minutes have passed since the later of its last update and the time it became major | REQ-24 |
| AC10 | While overdue, its lead and communications owner see a prompt on every signed-in screen; nobody else does | REQ-24 |
| AC11 | The prompt opens the incident with the update composer in view and focused | REQ-24 |
| AC12 | The prompt clears when an update is posted, the severity becomes SEV3 or the incident is resolved | REQ-24 |
| AC13 | The composer shows the secrets warning | NFR-06 |

## Business rules

- Posted updates cannot be edited or deleted.
- "Became major" is `majorSince` (set by F02; kept when severity moves between SEV1 and SEV2).
- One person holding both roles sees one prompt per incident.
- A viewer never sees the prompt, even if still named in a role.
- "Recently resolved" means resolved no more than 7 days (168 hours) ago.

## Errors and edge cases

| Case | Behaviour |
|---|---|
| Resolved while composing | 409 `incident_resolved`; text stays on screen |
| Several overdue incidents | One line each in the prompt, SEV1 first |
| Lead or communications owner changes while overdue | The prompt moves to the new person |
| No open or no recently resolved incidents | Each list says so |

## Out of scope

- Email (F06), public or unauthenticated status page, update templates.
- Reminding anyone outside the app about an overdue update.

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | Do overdue practice incidents prompt? REQ-24 does not exclude them | Yes |
| 2 | Can a wrong update be edited or withdrawn? | No; post a correction |

Practice incidents appear on the status page, per [design open question 2](../../design.md#open-questions).
