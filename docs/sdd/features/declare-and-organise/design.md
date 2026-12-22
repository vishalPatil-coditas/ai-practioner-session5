# F02 Declare and organise: design

Follows [global design](../../design.md). Differences and additions only.

## Screens

| Screen | Content in F02 | States |
|---|---|---|
| S03 `/incidents` | "Open" and "Resolved" lists: severity, title and practice badge, status, lead, declared | Skeleton; "No open incidents" with Declare (members); "No resolved incidents" |
| S04 `/incidents/new` | Title, severity (no default, with meanings), lead (defaults to you), practice checkbox | idle, invalid, busy. Viewers are redirected |
| S05 `/incidents/:id` | Blocks 1 (header), 2 (roles and severity) and 7 (automatic entries only) | open, read-only (viewer or resolved), not found |

- Until F04 and F05 add blocks 3 to 6, the timeline takes the full width.
- Unfilled role: "No communications owner yet."
- Change severity opens a dialog stating that SEV1 and SEV2 need a status update every 30 minutes.
- Until F03, a 409 shows "Someone else changed this" and reloads the value.
- The top bar gains **Declare incident** for members.

## API

| Method and path | Who | Body | Result |
|---|---|---|---|
| `GET /api/incidents` | signed in | – | `{open:[Summary], resolved:[Summary]}`; open by `declaredAt`, resolved by `resolvedAt`, newest first |
| `POST /api/incidents` | member | `{title, severity, leadId?, isPractice?}` | 201 `{incident}`; 422 |
| `GET /api/incidents/:id` | signed in | – | `{incident, timeline}`; 404 |
| `PATCH /api/incidents/:id` | member | one of `{severity, version}`, `{leadId, version}`, `{commsOwnerId, version}` (null clears) | 200 `{incident}`; 404; 409; 422 |

- `version` is that field's version. A body with two fields or an unknown field is 422.
- A 409 `current.value` is the severity or the user ID (or null).
- `Summary`: id, title, severity, status, isPractice, lead, declaredAt, resolvedAt.
- `incident`: Summary plus commsOwner, majorSince, revision, severityVersion, leadVersion, commsOwnerVersion. People are `{id, name, active}`.
- `timeline`: `[{id, type, details, author:{id,name}, createdAt}]`, newest first.

## Data

| Model | Fields |
|---|---|
| Incident | id, title, severity (`SEV1\|SEV2\|SEV3`), status (`open\|resolved`), isPractice, leadId, commsOwnerId?, declaredAt, resolvedAt?, majorSince?, revision, severityVersion, leadVersion, commsOwnerVersion (versions and revision start at 1) |
| TimelineEntry | id, incidentId, type (string), details (JSON), authorId, createdAt |

- Indexes: Incident `(status, declaredAt)`, `(status, resolvedAt)`; TimelineEntry `(incidentId, createdAt, id)`.
- Foreign keys restrict deletion (NFR-08).

## Timeline entries added here

| `type` | `details` | Shown as |
|---|---|---|
| `declared` | `{severity, lead:{id,name}, isPractice}` | Incident declared as SEV1 |
| `severity_changed` | `{from, to}` | Severity changed from SEV3 to SEV1 |
| `lead_changed` | `{from:{id,name}, to:{id,name}}` | Lead changed from A to B |
| `comms_owner_changed` | `{from\|null, to\|null}` | Communications owner changed from unfilled to B |
