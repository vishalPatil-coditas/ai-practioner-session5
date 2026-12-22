# F06 Status emails: spec

**Covers:** REQ-22, REQ-23, REQ-37 (status updates; follow-up reminders are F08). Respects REQ-04. **Depends on:** F05.

## Behaviour

- Each status update posted on a real incident is emailed to subscribers.
- Every user turns status emails on or off on their Account page.
- Email that fails is retried by a scheduled job. Practice incidents send none.

## Acceptance criteria

| # | Criterion | IDs |
|---|---|---|
| AC1 | An update on a real incident emails every subscriber the title, severity, update text, incident link and how to turn emails off | REQ-22 |
| AC2 | Status emails are on by default; a user who turns them off gets none for later updates | REQ-23 |
| AC3 | A signed-in user, viewers included, changes only their own setting; a signed-out request is refused | REQ-23, NFR-04 |
| AC4 | Deactivated users and users who have not accepted their invite get none. Checked when queued and before every send; an unsent email is cancelled | REQ-04, REQ-22 |
| AC5 | A user who turns emails off before a retry does not get it | REQ-23 |
| AC6 | A failing email service does not block or undo the update | REQ-22, REQ-20 |
| AC7 | A failed email is retried every 5 minutes until sent, without stopping other recipients' email | REQ-22 |
| AC8 | Repeated or overlapping runs do not send the same update to the same user again | REQ-22 |
| AC9 | A practice incident sends no status email | REQ-37 |
| AC10 | The post button reads **Post and email subscribers**, or **Post (no email: practice)** | REQ-37 |
| AC11 | When an allow list is set, no email goes to any other address | REQ-22 |
| AC12 | Each job run logs what it sent, failed and cancelled and the age of the oldest unsent email, with no addresses or incident text | REQ-22 |

## Business rules

- A subscriber is an active user who has accepted their invite and has status emails on. Members, viewers and admins alike, including the author.
- Recipients are those subscribed when the update is posted. Turning emails on later sends nothing older.
- The email shows the title and severity as they were when the update was posted.
- One email per update per user (`status:<updateId>:<userId>`). A crash between sending and recording can still repeat one (ADR-08).
- The setting affects status emails only, not invites, resets or follow-up reminders.

## Errors and edge cases

| Case | Behaviour |
|---|---|
| No subscribers | The update posts; nothing is queued |
| Saving the setting fails | The toggle returns to the saved value, with Retry |
| Incident resolved before a retry | The email is still sent; the update was posted |
| Line breaks in a title | Removed from the subject |

## Out of scope

- Per-incident or per-severity subscriptions, digests, HTML design.
- Delivery status in the app, bounce and complaint handling (SES alarm only).
- Unsubscribe without signing in.

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | Do users who have not accepted their invite get status emails? | No: incident data stays with people who can sign in (NFR-04), and a mistyped address gets nothing |
| 2 | Should a long-unsent status email be given up? A very late one may mislead | No; keep retrying. The unsent-email alarm flags it |
