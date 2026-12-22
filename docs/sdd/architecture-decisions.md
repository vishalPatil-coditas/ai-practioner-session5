# Architecture decisions

## ADR-01: One Next.js full-stack app in TypeScript

- **Status:** Accepted
- **Covers:** NFR-02; the base for all functional requirements
- **Context:** A few weeks of build by one person or a small team, one team of users.
- **Decision:** A single Next.js app serves pages and the API.
- **Rejected:** Django with HTMX (less code for sign-in, but TypeScript was preferred); React with NestJS (two apps to build and deploy); Spring Boot with React (most setup).
- **Consequences:** One language and one deployable. Invites and resets take more work than with Django.

## ADR-02: PostgreSQL with Prisma

- **Status:** Accepted
- **Covers:** NFR-03, NFR-08
- **Context:** Related records, transactions for timeline entries, records kept indefinitely.
- **Decision:** PostgreSQL, accessed through Prisma with checked-in migrations.
- **Rejected:** DynamoDB (cross-incident lists and filters are awkward); SQLite (does not suit several containers or managed backups).
- **Consequences:** A managed database to pay for and back up.

## ADR-03: Sign-in inside the app with Better Auth

- **Status:** Accepted
- **Covers:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, NFR-04, NFR-05
- **Context:** Email and password with invites, resets and immediate deactivation.
- **Decision:** Better Auth with sessions and rate-limit counters in the database, public sign-up off, roles and banning through its admin plugin. Cookie caching of sessions stays off. Failed sign-ins are limited by our own code, because Better Auth's limiter counts every request, successful or not.
- **Rejected:** Managed provider such as Cognito or Auth0 (an outside service to depend on); Auth.js (now maintained by the Better Auth team, and its password sign-in does not use database sessions); writing our own.
- **Consequences:** We own password security settings and reset emails. Deactivation takes effect on the next request.

## ADR-04: Separate AWS account with ECS Express Mode and RDS

- **Status:** Accepted
- **Covers:** NFR-05, NFR-07, NFR-08
- **Context:** Hosting, database and sign-in must share nothing with the production systems covered.
- **Decision:** A dedicated AWS account. The app runs as a container on ECS Express Mode (Fargate behind a load balancer with HTTPS), with RDS for PostgreSQL.
- **Rejected:** App Runner (closed to new customers since April 2026); managed platform such as Render (less work, but AWS was preferred); single VM (manual patching, TLS and backups); hand-built ECS (more setup than needed).
- **Consequences:** More setup and cost than a managed platform. A regional AWS outage that hits production could also hit this app.

## ADR-05: Polling for live updates

- **Status:** Accepted
- **Covers:** NFR-01
- **Context:** Changes must appear within 30 seconds for about 30 users.
- **Decision:** Open pages poll a revision number every 10 seconds and refetch only when it changes, keeping unsaved text.
- **Rejected:** WebSockets and server-sent events (connection handling and fan-out across containers, for a target polling already meets).
- **Consequences:** Up to about 10 seconds of delay and a small steady request load.

## ADR-06: Optimistic concurrency per edited item

- **Status:** Accepted
- **Covers:** NFR-03
- **Context:** Several people edit one incident at once.
- **Decision:** Impact, understanding, severity, roles, each action, attempt, follow-up and postmortem section have their own version. A save sends the version it read; a mismatch returns 409 with the current value, and the browser keeps the user's text.
- **Rejected:** Last write wins (loses text); locking (stale locks block people mid-incident); one version per incident (false conflicts); live co-editing (too much for the need).
- **Consequences:** Users merge conflicting text by hand.

## ADR-07: All writes go through domain services behind a JSON API

- **Status:** Accepted
- **Covers:** REQ-05, REQ-19, NFR-04
- **Context:** Permissions and timeline entries must apply however a change is made.
- **Decision:** Route handlers call domain services, which check the role and write the change and its timeline entry in one transaction.
- **Rejected:** Server Actions writing directly (harder to test through an API); database triggers for the timeline (author and meaning are hard to capture).
- **Consequences:** A thin extra layer, and one place to test the rules.

## ADR-08: Email through an outbox, SES and a scheduled task

- **Status:** Accepted
- **Covers:** REQ-01, REQ-03, REQ-22, REQ-32, REQ-37
- **Context:** An email failure must not block or undo a status update, and reminders must not repeat across containers.
- **Decision:** Status updates and reminders are recorded in an outbox table with a unique key, then sent through Amazon SES. EventBridge Scheduler runs a task every 5 minutes to retry and to queue reminders. Invite and reset links are sent directly, so tokens are not stored in the outbox.
- **Rejected:** Sending only inside the request (lost on failure); a timer inside the app (duplicates with several containers); SQS and a worker service (more parts than needed).
- **Consequences:** A retry can occasionally send an email twice. Retries take up to 5 minutes.

## ADR-09: Postmortem facts are read live, written sections are stored

- **Status:** Accepted
- **Covers:** REQ-27, REQ-28, REQ-35
- **Context:** Reopening and resolving again must not overwrite written text.
- **Decision:** Members edit only the written sections: summary, root cause, what went well and what to improve. Severity, duration, roles, impact, understanding, attempts, actions, status updates and timeline come from the incident record when the postmortem is viewed or exported. Duration runs from declaration to the latest resolution.
- **Rejected:** Copying everything into one editable document (goes out of date after a reopen).
- **Consequences:** Copied facts cannot be tidied in the postmortem; corrections are made by reopening the incident.
