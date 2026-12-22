# Requirements: production incident response

Source: [problem-statement.md](problem-statement.md). The first version serves **one team**.

## Roles

| Term | Meaning |
|---|---|
| Member | Engineer. Declares and edits any incident |
| Viewer | Leadership, support and others. Reads only |
| Admin | A member who can also manage users |
| Incident lead | Member running an incident. Shows responsibility; does not restrict editing |
| Communications owner | Member posting status updates. May be the same person as the lead |

## Functional requirements

### Access

| ID | Requirement | Goal | Priority | Acceptance criteria |
|---|---|---|---|---|
| REQ-01 | An admin invites a user by email as a member or a viewer | G2 | Must | Given an admin, when they invite an address with a role, then that address gets a link to set a password and the account has that role |
| REQ-02 | A user signs in with email and password | G2 | Must | Given an active account, when the correct password is entered, then the user is signed in; a wrong password is refused without saying whether the email exists |
| REQ-03 | A user resets a forgotten password by email | G2 | Must | Given an active account, when a reset is requested, then a single-use, expiring link is emailed and sets a new password |
| REQ-04 | An admin deactivates a user | G2 | Must | Given a deactivated user, when they try to sign in or use an existing session, then access is refused; their past entries keep their name |
| REQ-05 | A viewer cannot change anything about an incident | G2 | Must | Given a viewer, when they attempt any change through the screens or the API, then it is refused |

### Organising an incident

| ID | Requirement | Goal | Priority | Acceptance criteria |
|---|---|---|---|---|
| REQ-06 | A member declares an incident with a title and severity | G1 | Must | Given a member, when they submit a title and a severity, then an open incident is created with no other fields required |
| REQ-07 | The member who declares an incident becomes its lead unless they name another member | G1 | Must | Given a new incident with no other lead chosen, then the declarer is shown as lead |
| REQ-08 | A member assigns or changes the lead | G1 | Must | Given an open incident, when another member is chosen, then they are shown as lead |
| REQ-09 | A member assigns or changes the communications owner | G1 | Must | Given an open incident, when a member (including the lead) is chosen, then they are shown as communications owner |
| REQ-10 | An open incident shows which key role is unfilled | G1 | Should | Given no communications owner, then the incident page says so until one is assigned |
| REQ-11 | A member changes an incident's severity | G1 | Must | Given an open incident, when severity changes, then the new level is shown and the change is on the timeline |

### Shared current picture

| ID | Requirement | Goal | Priority | Acceptance criteria |
|---|---|---|---|---|
| REQ-12 | A member records the incident's impact | G2 | Must | Given an open incident, when impact is saved, then everyone viewing the incident sees it |
| REQ-13 | A member records the current understanding of the fault | G2 | Must | As REQ-12, for current understanding |
| REQ-14 | A member records a fix that has been tried, with its outcome | G2 | Must | Given an open incident, when an attempt is added with outcome worked, did not work or unknown, then it is listed with author and time; the outcome can be changed later |
| REQ-15 | A member creates an action with an owner | G2 | Must | Given an open incident, when an action is saved with a member as owner, then it is listed as to do |
| REQ-16 | A member changes an action's status | G2 | Must | Given an action, when it is set to to do, in progress or done, then the list shows the new status |
| REQ-17 | One summary view shows impact, current understanding, roles and open actions with owners | G2 | Must | Given a practice incident, when a person who has not followed it opens the view, then they can state impact, understanding and owners within 2 minutes without asking a responder |
| REQ-18 | A member adds a note or link to the timeline | G2 | Must | Given an open incident, when a note or link is added, then it appears with author and time; links open |
| REQ-19 | The app records changes on the timeline automatically | G4 | Must | Given a change to severity, status, role, impact, understanding, attempted fix or action, or a posted status update, then a timeline entry shows what changed, who and when |

### Status updates

| ID | Requirement | Goal | Priority | Acceptance criteria |
|---|---|---|---|---|
| REQ-20 | A member posts a status update on an incident | G3 | Must | Given an open incident, when an update is posted, then it is listed with author and time |
| REQ-21 | A read-only status page lists open incidents with their latest update | G3 | Must | Given a signed-in viewer, when they open the page, then each open incident shows title, severity and latest update; recently resolved incidents show as resolved |
| REQ-22 | Subscribers receive each posted status update by email | G3 | Must | Given a subscribed user, when an update is posted on a real incident, then they get an email with the title, severity, update text and a link |
| REQ-23 | A user turns status emails on or off | G3 | Must | Given a user who turned emails off, when an update is posted, then they get none |
| REQ-24 | The lead and communications owner are prompted when a major incident's update is overdue | G3 | Should | Given an open SEV1 or SEV2, when 30 minutes pass since the last update (or since it became major, if later), then both see a prompt in the app until an update is posted |

### Resolution, record and follow-ups

| ID | Requirement | Goal | Priority | Acceptance criteria |
|---|---|---|---|---|
| REQ-25 | A member marks an incident resolved | G4 | Must | Given an open incident, when it is resolved, then the time is recorded and it leaves the open list |
| REQ-26 | A member reopens a resolved incident | G4 | Should | Given a resolved incident, when reopened, then it is open again with its record intact |
| REQ-27 | The app assembles a postmortem draft when an incident is resolved | G4 | Must | Given a resolved incident, then a draft exists with severity, duration, roles, impact, understanding, attempted fixes, actions, status updates and timeline, plus empty sections for root cause, what went well and what to improve |
| REQ-28 | A member edits the postmortem | G4 | Must | Given a draft, when text is edited and saved, then it persists; reopening and resolving again does not overwrite written text |
| REQ-29 | A member adds a follow-up action with an owner and a due date | G4 | Must | Given a postmortem, when a follow-up is saved without an owner or due date, then it is refused |
| REQ-30 | A member marks a follow-up done | G4 | Must | Given an open follow-up, when marked done, then the completion date is recorded |
| REQ-31 | A list shows follow-ups across all incidents | G4 | Must | Given follow-ups, then the list shows owner, due date and status, and marks overdue ones |
| REQ-32 | The owner of an unfinished follow-up is reminded by email | G4 | Should | Given an open follow-up on a real incident, then the owner gets one email on the due date and one the day after |
| REQ-33 | The app shows the share of follow-ups closed by their due date | G4 | Could | Given follow-ups past due, then the percentage completed on or before the due date is shown, excluding practice incidents |
| REQ-34 | A user finds past incidents by title, severity or practice flag | G4 | Should | Given resolved incidents, when the list is searched or filtered, then only matching incidents show |
| REQ-35 | A user exports a postmortem as Markdown | G4 | Should | Given a postmortem, when exported, then a Markdown file contains all its sections and follow-ups |

### Practice

| ID | Requirement | Goal | Priority | Acceptance criteria |
|---|---|---|---|---|
| REQ-36 | A member declares an incident as practice | G1 | Should | Given the practice option, then the incident is clearly marked on every screen where it appears and in exports |
| REQ-37 | Practice incidents send no status or follow-up email | G1 | Should | Given a practice incident, when updates are posted or follow-ups fall due, then no email is sent |

## Non-functional requirements

| ID | Requirement | Goal | Priority | Acceptance criteria |
|---|---|---|---|---|
| NFR-01 | Changes reach other users without a manual reload | G2 | Must | With 30 users on one incident, a saved change appears for the others within 30 seconds |
| NFR-02 | Pages load quickly | G2 | Should | With 100 user accounts and 30 active on one incident, pages load within 2 seconds |
| NFR-03 | A save never silently overwrites another person's newer change | G2 | Must | Given two users editing the same field, when the second saves, then they are warned and no text is lost |
| NFR-04 | Incident data is available only to signed-in users | G2 | Must | A request without a valid session returns no incident data |
| NFR-05 | Credentials and traffic are protected | G2 | Must | Passwords are stored only as salted hashes; traffic uses HTTPS; repeated failed sign-ins are rate limited |
| NFR-06 | Users are warned not to paste secrets or customer data | G2 | Should | Free-text entry for notes and findings shows the warning |
| NFR-07 | The app does not depend on the team's production systems | G2 | Must | Its hosting, database and sign-in share nothing with the production systems it covers |
| NFR-08 | Incident records are kept indefinitely | G4 | Must | No job deletes incidents or postmortems; records survive restarts and redeploys |

## Business rules and data

| Rule | Detail |
|---|---|
| Severity | SEV1: full outage. SEV2: serious degradation. SEV3: minor |
| Major incident | SEV1 or SEV2; an update is due at least every 30 minutes |
| Incident status | Open or resolved. A resolved incident can be reopened |
| Action vs follow-up | An action is work during the incident; a follow-up is work after it, and has a due date |
| Owners | Only members can hold a role, an action or a follow-up |
| Email subscription | On by default for every user |
| First admin | Created when the app is set up |

## Out of scope

- Everything listed as out of scope in the [problem statement](problem-statement.md#scope).
- More than one team or organisation.
- AI-written postmortems.
- Google, Microsoft or other single sign-on.
- A formal availability target.
- Deleting incidents.

## Open questions

| # | Question | Affects |
|---|---|---|
| 1 | Who is the first real team to try it, and who decides to adopt it? | All |
| 2 | How long do these steps take today (baseline for G1–G4)? | Success measures |
| 3 | Are there hosting budget or data residency limits? | NFR-07, NFR-08 |
| 4 | How often must data be backed up, and how much loss is acceptable? | NFR-08 |
| 5 | Must it work on phones? Is there an accessibility standard to meet? | All screens |
| 6 | Is there an email service the team already uses? | REQ-01, REQ-03, REQ-22, REQ-32 |
