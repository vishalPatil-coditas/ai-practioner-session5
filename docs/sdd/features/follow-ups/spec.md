# F08 Follow-ups: spec

Covers: REQ-29, REQ-30, REQ-31, REQ-32, REQ-33. Also applies REQ-04, REQ-05, REQ-19, REQ-35, REQ-36, REQ-37, NFR-01, NFR-03, NFR-04, NFR-06, NFR-08. Depends on: F06, F07.

## Behaviour

- A member adds follow-ups to a postmortem and marks them done.
- A list shows follow-ups across all incidents, marks overdue ones and shows the on-time share.
- The owner of an unfinished follow-up is emailed on the due date and the day after.

## Acceptance criteria

| AC | Criterion | Covers |
|---|---|---|
| AC1 | A member adds a follow-up with a description, owner and due date, and it is listed on the postmortem | REQ-29 |
| AC2 | A follow-up without a description, owner or due date is refused | REQ-29 |
| AC3 | Only an active member or admin can be chosen as owner | REQ-29 |
| AC4 | A due date in the past is accepted and the follow-up shows as overdue | REQ-29, REQ-31 |
| AC5 | A member marks an open follow-up done and the completion date is recorded | REQ-30 |
| AC6 | A follow-up already done keeps its first completion date; a second attempt is refused with the current state | REQ-30, NFR-03 |
| AC7 | The list shows every follow-up with its incident, owner, due date and status, and an open one can be marked done from its row | REQ-31, REQ-30 |
| AC8 | A follow-up is overdue when it is open and its due date is before today in the team time zone | REQ-31 |
| AC9 | The list shows the percentage of past-due follow-ups completed on or before their due date, excluding practice incidents; with none past due it says so | REQ-33 |
| AC10 | For an open follow-up on a real incident the owner gets one email on the due date and one the day after, however often the job runs | REQ-32 |
| AC11 | No reminder is sent for a done follow-up, including one finished after its email was queued | REQ-32 |
| AC12 | No reminder is sent for a practice incident or to a deactivated owner | REQ-37, REQ-04 |
| AC13 | A reminder that fails to send is retried and arrives once; the failure does not block any save | REQ-32 |
| AC14 | The postmortem export lists all follow-ups | REQ-35 |
| AC15 | Viewers can read but not add or complete. Signed-out requests get no data | REQ-05, NFR-04 |
| AC16 | Adding and completing work while the incident is resolved or reopened, and each adds a timeline entry | REQ-19 |
| AC17 | The description field shows the secrets warning, and text is shown, emailed and exported as text | NFR-06 |
| AC18 | Follow-ups of practice incidents carry the practice badge wherever listed | REQ-36 |
| AC19 | Another person's change appears within 30 seconds without reload, and a half-typed follow-up is kept | NFR-01 |
| AC20 | Nothing can delete a follow-up | NFR-08 |

## Business rules

| Rule | Detail |
|---|---|
| Where added | On an existing postmortem, which needs a first resolve |
| Who | Any member adds or completes; being the owner is not required |
| Due date | A calendar date in `TEAM_TIME_ZONE`; past dates allowed |
| On time | Completion date (team time zone) on or before the due date |
| Past due | Due date before today. Follow-ups not yet past due are left out of the share, done or not |
| Reminder days | Only on the due date and the next day; no catch-up for earlier dates |
| Preference | "Status emails off" (REQ-23) does not stop reminders |
| Owner later demoted to viewer | Still reminded while active |
| Owner who has not accepted their invite | Not reminded (F06 recipient check) |

## Errors and edge cases

| Case | Result |
|---|---|
| Missing or invalid field, owner not an active member, impossible date (31 February) | 422 with the field named |
| Stale version, or already done | 409 `conflict` with `current: {value, version}` |
| Postmortem not created yet, unknown follow-up, or follow-up of another incident | 404 |
| Owner deactivated | Follow-up stays, name shown, no email |
| Due today | Open, not overdue |
| Percentage not whole | Rounded to the nearest whole number |

## Out of scope

- Editing, reassigning, reopening or deleting a follow-up (see open question 1).
- Filtering or sorting controls on the list, escalation, reminders beyond the two, in-app notifications.

## Open questions

| # | Question | Default |
|---|---|---|
| 1 | Can a follow-up be edited or reassigned, or a done one reopened? A deactivated owner's follow-up cannot be moved without this | No: add and mark done only, as in the requirements |
| 2 | At what time of day are reminders sent? | First job run after midnight, team time zone |
| 3 | Should a reminder be sent late if its day was missed (old date entered, or job down all day)? | No |
