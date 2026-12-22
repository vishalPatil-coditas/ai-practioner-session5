# F05 Status updates: design

Follows the [global design](../../design.md). Only the additions and differences are here.

## Screens and states

| Where | Content | States |
|---|---|---|
| S05 block 6 | Composer (F04 `FreeTextArea`, button **Post update**) above the list: body, author, time | empty: "No status update yet. Post the first one above."; busy, invalid, error with Retry; no composer for viewers or resolved, empty: "None recorded" |
| S08 `/status` (replaces F01's placeholder) | "Open" and "Resolved in the last 7 days"; per incident: severity badge, title link, practice badge, status badge, latest update and its time | loading, empty per list, not updating |
| Overdue banner (app shell, top of content) | "Status update overdue on “<title>”. **Post an update**" | hidden, shown |

- F06 changes the button label when email is added.
- Posting needs no confirm dialog. The composer keeps its draft (F03).
- Open incidents are ordered SEV1 first, then newest declared; resolved ones newest resolved first.
- S08 stays fresh the same way F03 keeps S03 fresh.
- The link goes to `/incidents/:id#post-update`; the page scrolls the composer clear of the sticky bar and focuses it, also when already on that incident.

## Data

| Change | Fields |
|---|---|
| New `StatusUpdate` | id, incidentId, body, authorId, createdAt |
| Indexes | `StatusUpdate(incidentId, createdAt)`; `Incident(status, resolvedAt)` if F02 has not added it |

## API

| Method and path | Who | Returns | Errors |
|---|---|---|---|
| `POST /api/incidents/:id/status-updates` `{body}` | member, open incident | 201 | 401, 403, 404, 409 `incident_resolved`, 422 |
| `GET /api/status` | any signed-in | `{open: [...], resolved: [...]}`; each: id, title, severity, status, isPractice, resolvedAt, latestUpdate `{body, createdAt}` or null | 401 |
| `GET /api/me/overdue-updates` | any signed-in | `{items: [{incidentId, title, severity, dueSince}]}`; empty for viewers | 401 |

- The banner needs `GET /api/me/overdue-updates` on every screen.
- The POST goes through F02's wrapper: update, `status_update_posted` timeline entry and revision bump in one transaction. It has no version, as updates are only added.
- S05 gets the update list from its loader, so F03's refetch picks it up.

## Validation

`body`: trimmed, 1 to 5000 characters. `http` and `https` addresses are linked as in F04; all text is escaped.

## Overdue rule

`dueSince = max(majorSince, latest update time) + 30 minutes`. Overdue when status is open, severity is SEV1 or SEV2 and server time is at or after `dueSince`. Computed on read; no job. The banner asks every 10 seconds, on navigation and after a post.
