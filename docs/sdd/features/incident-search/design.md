# F09 Incident search: design

Global design: [../../design.md](../../design.md) (S03). Mock-up: [layout.html](../../layout.html). Behaviour: [spec.md](spec.md).

## Screen

A filter bar above F02's open and resolved lists on S03.

| Control | Values |
|---|---|
| Search title | Text, applied 300 ms after typing stops |
| Status | All, Open, Resolved (chooses which lists show) |
| Severity | All, SEV1, SEV2, SEV3 |
| Type | All, Real, Practice |
| Clear | Shown when anything is set |

| State | Shows |
|---|---|
| Filtering | Current results stay until new ones arrive |
| No match | "No incidents match. Clear the search or filters." |
| No incidents at all | F02's empty state, unchanged |
| Error | Message with Retry |

- Below 640px the controls stack; results stay as cards.
- Each control has a visible label. The result count is announced politely; focus stays in the control.

## API

`GET /api/incidents` (F02) gains optional parameters. The response shape does not change.

| Parameter | Values | Meaning |
|---|---|---|
| `q` | 0 to 150 characters, trimmed | Title contains, case-insensitive |
| `status` | `open`, `resolved` | |
| `severity` | `SEV1`, `SEV2`, `SEV3` | |
| `practice` | `true`, `false` | `isPractice` |

An omitted parameter means all. An invalid or repeated value is 422; 401 without a session. The page URL uses the same names.

## Data

Indexes only, skipping any F02 already created.

| Index on `Incident` | Serves |
|---|---|
| (`status`, `declaredAt`) | Lists and status filter |
| (`severity`, `declaredAt`) | Severity filter |
| `title`, GIN with `gin_trgm_ops` | Substring search; the migration creates the `pg_trgm` extension |
