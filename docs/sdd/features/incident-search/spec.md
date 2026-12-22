# F09 Incident search: spec

Covers: REQ-34. Also applies REQ-36, NFR-01, NFR-02, NFR-04. Depends on: F07.

## Behaviour

On the Incidents screen any signed-in user searches by title and filters by severity, type (real or practice) and status.

## Acceptance criteria

| AC | Criterion | Covers |
|---|---|---|
| AC1 | Searching by title shows only incidents whose title contains the text, ignoring letter case, resolved ones included | REQ-34 |
| AC2 | The severity filter shows only incidents of that severity | REQ-34 |
| AC3 | The type filter shows all, only real or only practice incidents, and practice results carry the badge | REQ-34, REQ-36 |
| AC4 | The status filter shows all, only open or only resolved incidents | REQ-34 |
| AC5 | Search and filters combine: a result matches all of them | REQ-34 |
| AC6 | With no match the screen says so and offers to clear; clearing restores the full lists | REQ-34 |
| AC7 | Search text is matched literally, including `%`, `_`, `\` and quotes; surrounding spaces are ignored | REQ-34 |
| AC8 | An invalid filter value is refused by the API and ignored by the page | REQ-34 |
| AC9 | Search and filters survive reload, Back and returning from an incident | REQ-34 |
| AC10 | Automatic refresh keeps the search and filters and does not disturb typing | NFR-01 |
| AC11 | Viewers can search. Signed-out requests get no incident data | REQ-34, NFR-04 |
| AC12 | Results appear within 2 seconds with a history of 5,000 incidents | NFR-02 |

## Business rules

| Rule | Detail |
|---|---|
| Default | No search, all severities, types and statuses |
| Order | As the unfiltered list (F02) |
| Search field | Title only |

## Errors and edge cases

| Case | Result |
|---|---|
| Empty or spaces-only search | No title filter |
| Search over 150 characters | 422 from the API; the box stops at 150 |
| Search request fails | Keep the text and current results, show Retry |
| An older response arrives after a newer one | Ignored |
| A result changes and no longer matches | Leaves the results on the next refresh |

## Out of scope

- Searching impact, understanding, timeline or postmortem text.
- Filtering by date or person, several severities at once, saved searches, sorting, paging.
- Search on Status or Follow-ups.

## Open questions

| # | Question | Default |
|---|---|---|
| 1 | Should search cover more than the title? | No; REQ-34 names title, severity and practice flag |
| 2 | How large will the history get, and is paging needed? | No paging in the first version |
