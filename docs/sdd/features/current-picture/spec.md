# F04 Current picture: spec

**Covers:** REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-17, REQ-18, NFR-06. Adds the timeline entries for these changes (REQ-19). **Depends on:** F03.

## Behaviour

- Members record impact and current understanding, attempted fixes with an outcome, actions with an owner and status, and notes or links on the timeline.
- The incident page is the summary view: impact, understanding, roles and open actions with owners.
- Free-text entry shows the secrets warning.

## Acceptance criteria

| # | Criterion | IDs |
|---|---|---|
| AC1 | A member saves impact on an open incident; everyone viewing it sees the saved text | REQ-12 |
| AC2 | The same for current understanding | REQ-13 |
| AC3 | A save of impact or understanding based on an older version is refused with the newer text, and the typed text is kept | NFR-03, REQ-12, REQ-13 |
| AC4 | A member adds an attempted fix with outcome worked, did not work or unknown; it is listed with author and time | REQ-14 |
| AC5 | A member changes an attempted fix's outcome later; a stale change is refused with the newer value | REQ-14, NFR-03 |
| AC6 | A member creates an action with a description and an active member as owner; it is listed as to do | REQ-15 |
| AC7 | An action with no owner, or a viewer, deactivated or unknown user as owner, is refused | REQ-15 |
| AC8 | A member sets an action to to do, in progress or done and the list shows it; a stale change is refused with the newer value | REQ-16, NFR-03 |
| AC9 | Without opening or clicking anything, the incident page shows impact, understanding, lead, communications owner and every open action with its owner | REQ-17 |
| AC10 | A member adds a note or link; it appears on the timeline with author and time | REQ-18 |
| AC11 | `http` and `https` addresses open as links; other schemes are never links, and a note that is only such an address is refused | REQ-18 |
| AC12 | Each change to impact, understanding, an attempted fix or an action adds a timeline entry showing what changed, who and when | REQ-19 |
| AC13 | A viewer or signed-out client can change none of this, on screen or through the API | REQ-05, NFR-04 |
| AC14 | On a resolved incident these writes are refused and the edit controls are absent | REQ-12 to REQ-16, REQ-18 |
| AC15 | Every free-text entry shows "Do not paste passwords, keys or customer data." | NFR-06 |

## Business rules

- Only members (including admins) can own an action.
- "Open" actions are to do and in progress. Any status can change to any other.
- Impact and understanding have separate versions; saving one never conflicts with the other.
- Notes, attempted fixes and actions cannot be deleted (NFR-08).

## Errors and edge cases

| Case | Behaviour |
|---|---|
| Empty or too long description or note | 422 on the field |
| Impact or understanding saved empty | Allowed; the block shows its empty message |
| Saved text equals the current text | Nothing changes: no new version, no timeline entry |
| Action owner deactivated later | Action stays, with their name; status can still change |
| Attempt or action ID of another incident | 404 |
| Resolved while an editor is open | 409 `incident_resolved`; the typed text stays on screen |
| Network failure | Text kept, Retry offered (F03 drafts) |

## Out of scope

- Editing the text of an attempted fix, action or note; changing an action's owner.
- Action due dates (follow-ups have them: F08).
- File attachments, mentions, notifications for action owners.
- Detecting secrets in text.

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | Can an action's owner or text be changed after saving? | No; mark it done and add another |
| 2 | Can a note be edited or hidden, for example after a secret is pasted? | No |
| 3 | Must the incident title field also carry the secrets warning? NFR-06 names notes and findings; E2E-04 says free-text fields | Yes, show it there too |
