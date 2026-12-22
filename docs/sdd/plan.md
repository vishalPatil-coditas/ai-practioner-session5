# Technical plan: production incident response

Sources: [requirements.md](requirements.md), [architecture-decisions.md](architecture-decisions.md). Work items: [tasks.md](tasks.md).

## Tech stack

| Layer | Choice | ADR |
|---|---|---|
| Language / runtime | TypeScript on Node.js 26 LTS | ADR-01 |
| App | Next.js 16 (App Router), one deployable for UI and API | ADR-01 |
| Data | PostgreSQL 18, Prisma 7 | ADR-02 |
| Sign-in | Better Auth: email and password, sessions in the database | ADR-03 |
| Hosting | Separate AWS account: ECS Express Mode (Fargate), RDS | ADR-04 |
| Email | Amazon SES, behind a mailer interface | ADR-08 |
| Scheduled work | EventBridge Scheduler running a one-off ECS task | ADR-08 |
| Local development | Docker Compose: PostgreSQL and a mail catcher | – |

Versions are confirmed and pinned at scaffolding.

## Overview

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| W[Web app: pages and API]
  W --> S[Domain services]
  W --> A[Auth]
  S --> D[(PostgreSQL)]
  A --> D
  J[Scheduled job] --> D
  W --> M[Mailer]
  J --> M
  M --> E[Amazon SES]
```

| Component | Does |
|---|---|
| Web app | Server-rendered pages; JSON route handlers for writes, polling and export |
| Domain services | The only code that writes incident data: permission check, validation, conflict check, timeline entry, one transaction |
| Auth | Invite, sign-in, password reset, roles, deactivation, rate limiting |
| Database | All records, sessions, rate-limit counters and the email outbox |
| Mailer | Writes emails to the outbox and sends them |
| Scheduled job | Every 5 minutes: retries unsent email and queues due follow-up reminders |

## Data model

| Entity | Main fields and relations |
|---|---|
| User | name, email, role (admin, member, viewer), banned (Better Auth's flag, set when deactivated), statusEmails |
| Session, Account, Verification, RateLimit | Managed by Better Auth |
| Incident | title, severity, status, isPractice, lead, commsOwner, impact, understanding, declaredAt, resolvedAt, majorSince, revision |
| Attempt | incident, description, outcome, author |
| Action | incident, description, owner, status |
| StatusUpdate | incident, body, author |
| TimelineEntry | incident, type, details (old and new value, note or link), author, time |
| Postmortem | one per incident |
| PostmortemSection | postmortem, key (summary, root cause, went well, to improve), body |
| FollowUp | postmortem, description, owner, dueDate, completedAt |
| EmailDelivery | recipient, incident, kind, unique dedupe key, subject, body, attempts, claimedUntil, sentAt, cancelledAt |

- Separately edited items carry a `version` (ADR-06).
- `Incident.revision` rises on every change to the incident or anything under it (ADR-05).
- `majorSince` is set when an incident becomes SEV1 or SEV2, or is reopened as one. It is cleared at SEV3.
- Nothing deletes incidents or their children. Users are deactivated, not deleted.

## Interfaces

| API | Use |
|---|---|
| `/api/auth/*` | Sign-in, sign-out, password reset |
| `/api/auth/set-password` | Set a password from an invite or reset link (our own route) |
| `/api/users`, `/api/users/:id` | Invite, change role, deactivate (admin) |
| `/api/me/preferences` | Status emails on or off |
| `/api/incidents`, `/api/incidents/:id` | Declare, list and filter, read, update fields |
| `/api/incidents/:id/{resolve,reopen}` | Resolve and reopen |
| `/api/incidents/:id/{attempts,actions,notes,status-updates}` | Add and change incident items |
| `/api/incidents/:id/revision` | Cheap poll target for one incident |
| `/api/incidents/revision` | Cheap poll target for lists |
| `/api/me/overdue-updates` | Overdue update prompts for the lead and communications owner |
| `/api/incidents/:id/postmortem`, `.../sections`, `.../follow-ups` | Read and edit the postmortem |
| `/api/incidents/:id/postmortem/export` | Markdown file |
| `/api/follow-ups` | All follow-ups and the on-time share |
| `/api/status` | Open and recently resolved incidents |
| `/api/health` | Load balancer check, no data |

External systems: Amazon SES only.

## Cross-cutting

| Area | Approach |
|---|---|
| Authorisation | Every route and page checks the session. Domain services check the role, so viewers cannot write |
| State rules | Incident fields, attempts, actions and status updates change only while open. A resolved incident allows reopen, postmortem edits and follow-ups |
| Email recipients | Status and reminder email goes only to active users. Checked when queued and again before every send, including retries. An unsent email to a deactivated user is marked cancelled, so it is not retried or counted as unsent |
| Input | Validated with schemas at the API. Links must be `http` or `https`. Text is rendered escaped |
| CSRF | `SameSite` cookies and an `Origin` check on every write |
| Errors | One JSON shape. 401 no session, 403 role, 409 conflict (returns the current value), 422 invalid |
| Logging | Structured logs to CloudWatch, with a request ID. No passwords, tokens or incident text |
| Configuration | Environment variables, secrets in AWS Secrets Manager. Includes the team time zone for due dates |
| Secrets warning | One shared free-text component shows it (NFR-06) |

## Requirement coverage

| IDs | Met by |
|---|---|
| REQ-01, REQ-02, REQ-03, REQ-04 | Auth; Mailer for links; Mailer skips deactivated users (REQ-04) |
| REQ-05, NFR-04 | Session and role checks in Web app and Domain services |
| REQ-06, REQ-07, REQ-08, REQ-09, REQ-11 | Domain services: incident |
| REQ-10, REQ-17 | Web app: incident summary page |
| REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-18 | Domain services: incident items |
| REQ-19 | Domain services write the timeline in the same transaction |
| REQ-20 | Domain services: status updates |
| REQ-21 | Web app: status page |
| REQ-22, REQ-23 | Mailer and outbox; user preference |
| REQ-24 | Web app computes overdue from `majorSince` and the last update; no job |
| REQ-25, REQ-26 | Domain services: resolve and reopen |
| REQ-27, REQ-28, REQ-35 | Postmortem module (ADR-09) |
| REQ-29, REQ-30, REQ-31, REQ-33 | Domain services: follow-ups; follow-ups page |
| REQ-32 | Scheduled job and Mailer; one email per dedupe key |
| REQ-34 | Web app: incident list filters |
| REQ-36 | `isPractice` flag shown by a shared badge and in exports |
| REQ-37 | Mailer refuses status and follow-up email for practice incidents |
| NFR-01 | Revision polling every 10 seconds (ADR-05) |
| NFR-02 | Server rendering, indexed queries; load test (T-12) |
| NFR-03 | Version checks (ADR-06) |
| NFR-05 | Better Auth hashing; our own limit on failed sign-ins (ADR-03); HTTPS at the load balancer |
| NFR-06 | Shared free-text component |
| NFR-07 | Separate AWS account |
| NFR-08 | RDS backups and deletion protection; no delete paths |

No gaps.

## Delivery order

| Milestone | Delivers |
|---|---|
| M1 Foundation | Skeleton, database, sign-in and user management, first deploy to AWS |
| M2 Run an incident | REQ-06 to REQ-19, REQ-36, live updates, conflict handling |
| M3 Keep people informed | REQ-20 to REQ-24, REQ-37 |
| M4 Close the loop | REQ-25 to REQ-33 |
| M5 Finish | REQ-34, REQ-35, load test, restore drill |

## Risks and open questions

| Risk | Mitigation |
|---|---|
| AWS setup takes a large part of a few-week build | Deploy a bare skeleton in M1; keep to Express Mode defaults |
| SES starts in a sandbox that only sends to verified addresses | Request production access early (T-07) |
| AWS running cost is higher than a small managed platform | Estimate in the infrastructure phase |
| Better Auth may not cover invite links as designed | Prove it first (T-03) |

| # | Open question | Default until answered |
|---|---|---|
| 1 | Is there an email service the team already uses? | Amazon SES |
| 2 | Hosting budget, AWS region, data residency limits? | Smallest sizes; region chosen in the infrastructure phase |
| 3 | How often to back up, and how much loss is acceptable? | RDS point-in-time recovery, longest automated retention |
| 4 | Phones and accessibility standard? | Responsive layout; decide in global design |
| 5 | How long does a resolved incident stay on the status page? | 7 days |

Team, adoption and baseline questions stay in [requirements.md](requirements.md#open-questions).
