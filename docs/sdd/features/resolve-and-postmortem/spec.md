# F07 Resolve and postmortem: spec

Covers: REQ-25, REQ-26, REQ-27, REQ-28, REQ-35. Also applies REQ-05, REQ-19, REQ-36, NFR-01, NFR-03, NFR-04, NFR-06, NFR-08. Depends on: F05.

## Behaviour

- A member resolves an open incident. The time is recorded and a postmortem draft is created on the first resolve.
- A resolved incident is read-only. A member can reopen it.
- The postmortem shows facts read from the incident and four written sections that members edit: summary, root cause, what went well, what to improve.
- Any signed-in user can export the postmortem as Markdown.

## Acceptance criteria

| AC | Criterion | Covers |
|---|---|---|
| AC1 | Resolving an open incident records the time. It leaves the open list, appears in the resolved list, shows as resolved on Status and raises no overdue prompt | REQ-25, REQ-21, REQ-24 |
| AC2 | Resolve and reopen each add a timeline entry with who and when | REQ-19 |
| AC3 | Resolving a resolved incident is refused and the recorded time does not change, also when two members resolve at once | REQ-25 |
| AC4 | Resolve and Reopen ask for confirmation. Resolving opens the postmortem and does not warn about open actions | REQ-25, REQ-26 |
| AC5 | Reopening makes the incident open with its whole record intact. A SEV1 or SEV2 starts a new 30-minute update period from the reopen time | REQ-26, REQ-24 |
| AC6 | Reopening an open incident is refused | REQ-26 |
| AC7 | While resolved, every change to severity, roles, impact, understanding, attempted fixes, actions, notes and status updates is refused, including one sent at the same moment as the resolve | REQ-25, REQ-05 |
| AC8 | A resolved incident shows no edit controls except Reopen and links to its postmortem. The link stays while the incident is reopened. Text someone was typing when it was resolved is kept | REQ-25, NFR-03 |
| AC9 | After resolving, the draft holds severity, duration, roles, impact, understanding, attempted fixes, actions, status updates, timeline and the four sections, empty | REQ-27 |
| AC10 | Facts always show the current incident record. Duration runs from declaration to the latest resolution | REQ-27 |
| AC11 | A member edits a section and the saved text persists | REQ-28 |
| AC12 | Reopening and resolving again does not overwrite written text or create a second draft | REQ-28 |
| AC13 | A save based on an older version of a section is refused with the newer text, and the writer's text is kept | NFR-03 |
| AC14 | Viewers can read and export but cannot resolve, reopen or edit. Signed-out requests get no data | REQ-05, NFR-04 |
| AC15 | Section editors show the secrets warning. Typed text is shown and exported as text, never run as markup | NFR-06 |
| AC16 | The export is a Markdown file with all facts and all sections, including empty ones | REQ-35 |
| AC17 | A practice incident is marked on the postmortem and in the export | REQ-36 |
| AC18 | A change to the postmortem or a resolve or reopen reaches other open pages within 30 seconds | NFR-01 |
| AC19 | Nothing can delete a postmortem or a section | NFR-08 |

## Business rules

| Rule | Detail |
|---|---|
| Who | Members (including admins) resolve, reopen and edit. Lead or communications owner is not required |
| Draft | One per incident, created at the first resolve, kept after a reopen |
| Editing | Sections are editable once the draft exists |
| Reopen | Clears the resolved time; earlier resolutions remain on the timeline |
| Timeline | Section edits are not timeline entries (not in the REQ-19 list) |

## Errors and edge cases

| Case | Result |
|---|---|
| Resolve a resolved incident | 409 `incident_resolved` |
| Reopen an open incident | 409 `incident_open` |
| Incident write while resolved | 409 `incident_resolved` |
| Stale section version | 409 `conflict` with `current: {value, version}` |
| Postmortem or export before the first resolve, or unknown incident | 404 |
| Section over the length limit, unknown field, missing version | 422 |
| Postmortem open while the incident is reopened | Duration reads "Not resolved"; facts stay live |
| Person named in the record is deactivated | Name is still shown and exported |

## Out of scope

- Follow-ups on the postmortem and in the export (F08). Search of resolved incidents (F09).
- Editing copied facts inside the postmortem, AI-written text, other export formats.
- Version history of sections, sign-off or publishing of a postmortem.

## Open questions

| # | Question | Default |
|---|---|---|
| 1 | Can the postmortem be edited while its incident is reopened? | Yes; no requirement forbids it and written text is versioned |
| 2 | Should postmortem edits appear on the incident timeline? | No |

Global design open question 4 (warn when resolving) keeps its default: no warning.
