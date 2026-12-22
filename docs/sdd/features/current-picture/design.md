# F04 Current picture: design

Follows the [global design](../../design.md#incident-screen-s05). Only the additions and differences are here.

## Screens and states (S05)

| Block | Content | States |
|---|---|---|
| 3 Impact, Current understanding | F03 Editable field, one each | view, editing, saving, conflict, error, read-only; empty: "No impact recorded yet." / "No understanding recorded yet." |
| 4 Actions | Open actions (oldest first) with owner and status select; done ones under a collapsed "N done"; add form: description, member picker (F02), **Add action** | empty: "No actions yet. Add one and give it an owner." |
| 5 Attempted fixes | Description, author, time, outcome select (oldest first); add form: what was tried, outcome (preset Unknown), **Add fix** | empty: "Nothing tried yet. Record the first attempt." |
| 7 Timeline | **Note or link** composer above F02's list; new entry types rendered | invalid, busy, error with Retry |

- Viewers and resolved incidents: no forms or Edit buttons, selects shown as text, empty lists say "None recorded".
- Layout: blocks 3 to 5 in the main column, 6 and 7 in the side column at 960px and up; one column below, with the sticky "jump to" bar. Block 6 is filled by F05.
- Conflicts: text uses **Save mine / Discard mine**, selects use **Use mine / Keep theirs** (F03).
- Add forms keep drafts and handle 401 through F03.

## Shared free-text component

`FreeTextArea`: label, textarea, the warning "Do not paste passwords, keys or customer data." linked with `aria-describedby`, and an error message. States: empty, typing, invalid.

- Used for impact, understanding (inside F03's Editable field, replacing its plain textarea), attempted fix, action and note inputs. F05 and F07 reuse it.
- The warning is also exported on its own and placed under the incident title input on S04 (see spec open question 3).

## Data

| Change | Fields |
|---|---|
| `Incident` (F02 model) | `impact`, `understanding` (text, default empty); `impactVersion`, `understandingVersion` (start as F02's version columns do) |
| New `Attempt` | id, incidentId, description, outcome (`worked`, `did_not_work`, `unknown`), authorId, createdAt, version |
| New `Action` | id, incidentId, description, ownerId, status (`todo`, `in_progress`, `done`; default `todo`), createdById, createdAt, version |
| Indexes | `Attempt(incidentId, createdAt)`, `Action(incidentId, createdAt)` |

No cascading deletes.

## API

All writes: member only, open incident only, `Origin` check, through F02's wrapper (one transaction with the revision bump and timeline entry).

| Method and path | Body | Success | Errors besides 401, 403, 404 |
|---|---|---|---|
| `PATCH /api/incidents/:id` (F02 route, two new fields) | `{impact, version}` or `{understanding, version}` | 200 | 409 `conflict`, 409 `incident_resolved`, 422 |
| `POST /api/incidents/:id/attempts` | `{description, outcome}` | 201 | 409 `incident_resolved`, 422 |
| `PATCH /api/incidents/:id/attempts/:attemptId` | `{outcome, version}` | 200 | 409 `conflict`, 409 `incident_resolved`, 422 |
| `POST /api/incidents/:id/actions` | `{description, ownerId}` | 201 | 409 `incident_resolved`, 422 |
| `PATCH /api/incidents/:id/actions/:actionId` | `{status, version}` | 200 | 409 `conflict`, 409 `incident_resolved`, 422 |
| `POST /api/incidents/:id/notes` | `{text}` | 201 | 409 `incident_resolved`, 422 |

Reads: the S05 loader and `GET /api/incidents/:id` also return impact, understanding, their versions, attempts and actions, so F03's refetch picks them up.

## Validation

| Field | Rule (text is trimmed) |
|---|---|
| impact, understanding | 0 to 5000 characters |
| note | 1 to 5000 |
| attempt and action description | 1 to 500 |
| ownerId | Active user with role member or admin |
| note that is a single token | Refused if it is a `javascript:`, `data:`, `vbscript:` or `file:` address, or `scheme://` other than `http`/`https` |

## Timeline entry types

| Type | Details | Shown as |
|---|---|---|
| `impact_changed`, `understanding_changed` | old, new | "Impact changed" with old and new in a disclosure |
| `attempt_added` | attemptId, description, outcome | "Attempted fix added: …" |
| `attempt_outcome_changed` | attemptId, description, old, new | "Outcome of … : Unknown to Worked" |
| `action_added` | actionId, description, ownerId | "Action added: … (owner)" |
| `action_status_changed` | actionId, description, old, new | "… : To do to Done" |
| `note`, `link` | text | The text; `link` when it is only an address |

Text is rendered escaped. Only `http` and `https` addresses become links (`target="_blank"`, `rel="noopener noreferrer"`).
