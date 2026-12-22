# Project-level tasks

Feature tasks are added in feature planning. See [plan.md](plan.md).

## M1 Foundation

- [ ] T-01 Set up the Next.js app, linting, tests and local PostgreSQL and mail catcher (covers ADR-01, ADR-02; depends on: none)
- [ ] T-02 Create the database schema, migrations and first-admin seed (covers REQ-01, NFR-08, ADR-02; depends on: T-01)
- [ ] T-03 Set up Better Auth and prove invite link, reset, deactivation and rate limiting (covers REQ-01, REQ-02, REQ-03, REQ-04, NFR-05, ADR-03; depends on: T-02)
- [ ] T-04 Build the domain service and API conventions: role checks, validation, errors, timeline, version conflicts (covers REQ-05, REQ-19, NFR-03, NFR-04, ADR-06, ADR-07; depends on: T-03)
- [ ] T-07 Create the separate AWS account, verify a sending domain and request SES production access (covers NFR-07, ADR-04, ADR-08; depends on: none)
- [ ] T-08 Define infrastructure as code: ECS Express Mode service, RDS with backups and deletion protection, secrets, HTTPS (covers NFR-05, NFR-07, NFR-08, ADR-04; depends on: T-07)
- [ ] T-09 Build the deploy pipeline, including database migrations. First set the GitHub branch and environment rules (Team plan), and prove that another branch cannot deploy to production (covers NFR-08, ADR-04; depends on: T-01, T-08)
- [ ] T-10 Add structured logging, the health check and basic alarms (covers ADR-04; depends on: T-08)

## M2 and M3 Shared mechanisms

- [ ] T-05 Build revision polling and the shared free-text component with the secrets warning (covers NFR-01, NFR-06, ADR-05; depends on: T-04)
- [ ] T-06 Build the email outbox, SES mailer and scheduled task, sending only to active users (covers REQ-04, REQ-22, REQ-32, REQ-37, ADR-08; depends on: T-04, T-08)

## M5 Finish

- [ ] T-11 Restore a database backup as a drill and write down the steps (covers NFR-08; depends on: T-08)
- [ ] T-12 Load test with 100 accounts and 30 active users on one incident (covers NFR-01, NFR-02; depends on: T-05, T-09)
