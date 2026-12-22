# F02 Declare and organise: spec

Covers REQ-06, REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-19, REQ-36. Depends on: F01.

## Behaviour

- A member declares an incident with a title and severity, optionally naming a lead and marking it as practice.
- On the incident page, members change severity and assign the lead and communications owner.
- Every one of these changes is written to the timeline.
- Everyone signed in sees the open and resolved lists and each incident.

## Acceptance criteria

| # | Criterion | Covers |
|---|---|---|
| AC1 | A member declaring with only a title and severity gets an open incident and lands on its page | REQ-06 |
| AC2 | A title of 1 to 150 characters (trimmed) and a severity are required; otherwise nothing is created | REQ-06 |
| AC3 | The declarer is lead unless they name another active member | REQ-07 |
| AC4 | A member changes the lead of an open incident and the new lead is shown | REQ-08 |
| AC5 | A member assigns, changes or clears the communications owner; it may be the lead | REQ-09 |
| AC6 | Only active members can be chosen for either role | REQ-08, REQ-09 |
| AC7 | An open incident with no communications owner says so until one is assigned | REQ-10 |
| AC8 | A severity change is confirmed in a dialog; nothing saves before that; the new level is shown | REQ-11 |
| AC9 | `majorSince` is set on becoming SEV1 or SEV2, kept between the two, and cleared at SEV3 | REQ-11 |
| AC10 | Declaration and each severity and role change add a timeline entry showing what changed, who and when, newest first, in the same transaction as the change | REQ-19 |
| AC11 | A practice incident shows the practice badge in both lists and on its page | REQ-36 |
| AC12 | The Incidents screen lists open and resolved incidents | REQ-06 |
| AC13 | Viewers see the lists and incidents with no edit controls; their writes get 403 | REQ-05 |
| AC14 | Signed-out requests get no incident data | NFR-04 |
| AC15 | Changes to a resolved incident get 409 `incident_resolved` | REQ-08, REQ-11 |
| AC16 | A change made with an out-of-date version gets 409 `conflict` with the current value and changes nothing | NFR-03 |

AC13 to AC16 apply F01's REQ-05 and NFR-04, the [state rules](../../plan.md#cross-cutting) and F03's NFR-03 on the server.

## Business rules

| Rule | Detail |
|---|---|
| Severity | SEV1 full outage, SEV2 serious degradation, SEV3 minor. SEV1 and SEV2 are major |
| Status | `open` or `resolved`. New incidents are open; resolving is F07 |
| Practice | Chosen at declaration |
| Lead | Always set. Communications owner may be unfilled |
| No change | Choosing the current value saves nothing and adds no entry |

## Errors and edge cases

| Case | Behaviour |
|---|---|
| Unknown incident ID | 404 page or `not_found` |
| Chosen member deactivated or made a viewer before save | 422 on the field |
| Current lead or owner deactivated later | Name stays, marked "(deactivated)"; a member can change it |
| Two people declare the same outage | Two incidents; no merge or delete |
| Double click on Declare | Button is busy after the first click |

## Out of scope

Search and filters (F09); resolve and reopen (F07); live updates and the conflict choices (F03); impact, understanding, notes, actions, fixes (F04); deleting incidents.

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | Can the practice flag be changed after declaring? | No |
| 2 | Can the title be edited after declaring? No requirement asks for it | No |
| 3 | Should a deactivated lead or communications owner count as unfilled (REQ-10)? | No; shown as "(deactivated)" |
| 4 | Can the lead be cleared? | No, only replaced |
| 5 | Should practice incidents be listed with real ones? | Yes, with the badge (as [design.md open question 2](../../design.md#open-questions)) |
