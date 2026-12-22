# F03 Live collaboration: design

Follows the [global design patterns](../../design.md#patterns) for conflict, unsaved text, signed out, errors and live update. Differences and additions only.

## Screens

| Screen | Added |
|---|---|
| S03, S05 | Freshness indicator ("Live · updated just now" or "Not updating · last updated 14:32"), bottom banner, polite announcement when data changes |
| S05 roles and severity | Conflict choice under the control: "Someone else changed this to SEV2. You chose SEV1." |
| S04 | Title is kept as a draft |
| S01 | Honours `?next=` |
| S10 and account menu | Sign-out clears drafts |

## Components

| Component | States |
|---|---|
| Freshness indicator | live, not updating |
| Versioned select | idle, saving, conflict, error, resolved, read-only |
| Editable field | view, editing, saving, conflict, error, read-only, read-only with unsaved text |

- Editable field on a viewer or resolved page with a draft shows "Your unsaved text" with Discard, so nothing is lost.
- Editable field is built and tested here; F04 is its first user.

## API

| Method and path | Who | Result |
|---|---|---|
| `GET /api/incidents/:id/revision` | signed in | 200 `{"token":"12"}`; 401; 404 |
| `GET /api/incidents/revision` | signed in | 200 `{"token":"<count>.<sum of revisions>"}`; 401 |

- Both send `Cache-Control: no-store`.
- The list token only grows, because nothing is deleted and revisions only rise. S08 (F05) can use it too.

## Data

No changes.

## Timing

| Setting | Value |
|---|---|
| Interval | 10 seconds, counted from the end of the previous check |
| Request time-out | 5 seconds |
| "Not updating" | After 2 failed checks in a row, or at once when the browser goes offline |
