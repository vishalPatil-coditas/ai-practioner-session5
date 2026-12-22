# F08 Follow-ups: design

Global design: [../../design.md](../../design.md) (S06, S07, emails). Behaviour: [spec.md](spec.md).

## Screens and states

| Screen | Addition | States |
|---|---|---|
| S06 | **Follow-ups** block: list (description, owner, due date, status, **Mark done**) and add form (description, member picker, date) | empty "No follow-ups yet" ("None recorded" for viewers), saving, invalid, conflict, error |
| S07 | On-time line, then a Data list: follow-up (links to the postmortem), incident, owner, due, status, action | skeleton, empty "No follow-ups", not updating |
| Status badge | **Open**, **Overdue**, **Done <date>**; always text | |
| Practice | Practice badge beside the incident title | |

- Order: open by due date (oldest first), then done by completion time (newest first).
- On-time line: "75% closed by their due date (3 of 4 past due, practice excluded)", or "No follow-ups past due yet".
- Conflict on Mark done: refresh the row and say it was already done.
- The add form uses the F04 free-text component (warning) and keeps its draft (F03).
- Difference from the global design: S07 refetches every 10 seconds with the freshness indicator (NFR-01), without waiting for a revision change, because overdue marks also change with the date.

## Data

`FollowUp`: id, postmortemId, description, ownerId, dueDate (date), completedAt?, completedById?, createdById, createdAt, version (default 1). Indexes: `postmortemId`, `ownerId`, (`completedAt`, `dueDate`). Restrict on delete.

## API

All need a session; writes need the member role and a matching `Origin`.

| Route | Body | Success | Errors |
|---|---|---|---|
| `POST /api/incidents/:id/postmortem/follow-ups` | `{description, ownerId, dueDate: "YYYY-MM-DD"}` | 201 follow-up | 401, 403, 404, 422 |
| `PATCH /api/incidents/:id/postmortem/follow-ups/:followUpId` | `{done: true, version}` | 200 follow-up | 401, 403, 404, 409 `conflict`, 422 |
| `GET /api/follow-ups` | | 200 `{today, items, onTime: {onTime, pastDue, percent}}` (`percent` null when `pastDue` is 0) | 401 |

- Each item: id, description, owner, dueDate, completedAt, state (`open`, `overdue`, `done`), version, incident {id, title, isPractice}.
- `GET .../postmortem` (F07) gains `followUps`. The export gains a **Follow-ups** section: description, owner, due date, state and completion date.

## Writes

Through the F02 wrapper, allowed on resolved and reopened incidents: add (timeline `follow_up_added`) and complete (timeline `follow_up_done`). Both raise `revision`.

## Validation

| Field | Rule |
|---|---|
| `description` | Trimmed, one line, 1 to 500 characters |
| `ownerId` | Active user with role member or admin |
| `dueDate` | Real calendar date, `YYYY-MM-DD` |
| `done` | `true` only |

## Reminders

| Step | Rule |
|---|---|
| Queue (every job run) | Open follow-ups, real incident, active owner: due date = today queues `due`; due date = yesterday queues `late` |
| Once only | Unique key `followup:<followUpId>:due\|late:<userId>` |
| Before every send | F06 recipient and practice checks; the F06 "still wanted" check for this kind cancels (`cancelledAt`) if the follow-up is done (id read from the key) |
| Content | `EmailDelivery` row of kind `follow_up_reminder`, subject and body written at queue time: `Follow-up due: <description>`; due date, incident title, postmortem link |
