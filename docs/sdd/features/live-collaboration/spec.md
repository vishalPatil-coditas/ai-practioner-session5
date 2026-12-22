# F03 Live collaboration: spec

Covers NFR-01, NFR-03. Depends on: F02.

## Behaviour

- Open incident pages and the incidents list update themselves, and say when they cannot.
- A save that would overwrite someone's newer change is stopped and the user chooses.
- Typed text survives live updates, failed saves and signing in again.

## Acceptance criteria

| # | Criterion | Covers |
|---|---|---|
| AC1 | A saved change appears on another user's open incident page within 30 seconds without reload | NFR-01 |
| AC2 | The same for the incidents list, including new incidents | NFR-01 |
| AC3 | Open pages check every 10 seconds, refetch only after a change, and check at once when the tab becomes visible or the connection returns | NFR-01 |
| AC4 | A live update does not move focus, close an editor or replace typed text | NFR-01, NFR-03 |
| AC5 | While checks fail, a banner says "Not updating. Last updated HH:MM" and every freshness indicator agrees; all clear on recovery | NFR-01 |
| AC6 | A conflicting drop-down change shows the newer value and the user's choice, with **Use mine** and **Keep theirs**; nothing is overwritten without a choice | NFR-03 |
| AC7 | A conflicting text save shows the newer text above the user's, which stays editable; **Save mine** writes it, **Discard mine** shows the newer one | NFR-03 |
| AC8 | A save carries the version the user saw when they began editing or choosing, even if the page has since updated | NFR-03 |
| AC9 | Unsaved text stays in the tab until saved or discarded, and is cleared on sign-out. Cancel asks before discarding changed text; closing the tab warns | NFR-03 |
| AC10 | An ended session sends the user to sign in and back to the same page with their text. Only paths inside the app are followed | NFR-03 |
| AC11 | A failed save keeps the input and offers Retry. A retry of a save that had already applied counts as saved | NFR-03 |
| AC12 | The check endpoints need a session and return only a change marker | NFR-01 |
| AC13 | If the incident was resolved meanwhile, the save is refused, the user is told and their text is kept | NFR-03 |

## Business rules

| Rule | Detail |
|---|---|
| Conflict unit | One field or item; changes to different fields never conflict (ADR-06) |
| Merging | By hand; no automatic merge |

## Errors and edge cases

| Case | Behaviour |
|---|---|
| Second conflict after Use mine or Save mine | Shown again with the newest value |
| 403 on save (role changed) | "Your role can read but not change this"; text kept |
| 500 or time-out on save | Treated as a failed save (AC11) |
| Deactivated while the page is open | Sent to sign in; sign-in is refused |
| Page reloaded with a draft | Editor reopens with the text and its original version |

## Out of scope

Presence or typing indicators, live co-editing, push connections (ADR-05), highlighting what changed. The 30-user load check is T-12.

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | Should an open editor warn that a newer value has arrived before the user saves? | No; the choice appears on save |
| 2 | Should unsaved text survive closing the tab? | No, as the [global design](../../design.md#patterns) says "in the browser tab" |
