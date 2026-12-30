# Incident Response

A web app where an engineering team runs a production incident in one place: who is doing what, what is known to be broken, what has been tried, status updates, and the postmortem and follow-ups afterwards. It is for internal use by one team, and is hosted apart from the production systems it covers.

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL 18 and Prisma 7.

## Plan

The whole plan is in the [docs](docs) folder, under [docs/sdd](docs/sdd). It is the source of truth, so read the relevant part before building anything.

- **Project-wide:** the problem statement, requirements, architecture decisions, technical plan, design, infrastructure plan, tasks and test plan, listed under [Documents](#documents).
- **Feature-wise:** each feature has its own folder, `docs/sdd/features/<name>/`, with `spec.md`, `design.md`, `plan.md`, `tasks.md` and `test-cases.md`. The [Features](#features) table lists them.

## Status

All nine [features](#features) are built: accounts and roles, declaring and organising incidents, live collaboration, the current picture, status updates and their emails, resolving with a postmortem, follow-ups with reminders, and incident search. The infrastructure (the separate AWS account, HTTPS, the deploy pipeline, the scheduler for the job, backups and alarms) is planned but not set up, so the app runs only locally.

## Needs

- Node.js 26 (see `.nvmrc`); 24 also works
- Docker with Compose, for the local database and mail catcher

## Set up

```sh
npm ci
cp .env.example .env
npm run services:up
# On the first start, give the database a few seconds to become healthy.
npm run db:migrate
npm run db:seed
npm run dev
```

The app is at http://localhost:3000. Sign in with the `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` from `.env`; invites and resets arrive in the mail catcher. The health check is at http://localhost:3000/api/health.

| Service             | Address               |
| ------------------- | --------------------- |
| PostgreSQL          | `127.0.0.1:5432`      |
| Mail catcher (SMTP) | `127.0.0.1:1025`      |
| Mail catcher (web)  | http://127.0.0.1:8025 |

## Commands

| Command                                         | Does                                                       |
| ----------------------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                                   | Start the development server                               |
| `npm run build`                                 | Generate the Prisma client and build                       |
| `npm start`                                     | Start the built app                                        |
| `npm run lint`                                  | ESLint                                                     |
| `npm run typecheck`                             | Generate Prisma client and route types, then `tsc`         |
| `npm test`                                      | Vitest (needs the services running)                        |
| `npm run test:e2e`                              | Playwright against a production build (needs the services) |
| `npm run format` / `npm run format:check`       | Prettier                                                   |
| `npm run services:up` / `npm run services:down` | Start or stop PostgreSQL and the mail catcher              |
| `npm run db:migrate`                            | Apply the migrations                                       |
| `npm run db:seed`                               | Create the first admin; does nothing if one exists         |
| `npm run job`                                   | Queue follow-up reminders and send unsent emails           |

After changing `prisma/schema.prisma`, run `npx prisma migrate dev --name <change>` to add a migration and update the client.

## Tests

The tests need the services running (`npm run services:up`) but no `.env` file. They use their own databases, `incident_response_test` and `incident_response_e2e_test`, which are created on the first run and emptied by the tests. They share the mail catcher, so do not run the two suites at the same time.

```sh
npm ci
npm run services:up
npm test
```

### End to end

Install the browsers once (on Linux add `--with-deps` for the system libraries), then run the suite:

```sh
npx playwright install chromium webkit
npm run test:e2e
```

This builds the app, serves it on port 3100 (`E2E_PORT` changes it) and runs every scenario of the [test plan](docs/sdd/testing/e2e-plan.md) in desktop Chromium, and the phone ones in WebKit too. A server already listening on that port is used as it is, so stop it after changing the code. Traces and screenshots of failures are kept in `test-results/`.

The order is set in `playwright.config.ts`: `empty-database` first, then `chromium` and `phone`, then `alone` and `alone-phone`, whose tests measure positions on a shared list, then `mail-outage`, which makes sending fail, and last `follow-through`, which empties the database. A project runs only after the ones before it have passed. To run one file alone:

```sh
npx playwright test e2e/follow-ups.spec.ts --project=chromium --no-deps
```

The mail catcher needs the settings in `compose.yaml`: failure injection (`MP_ENABLE_CHAOS`) and room for the more than 1,000 emails of a full run (`MP_MAX_MESSAGES`). After changing that file, run `npm run services:up` again. If a run is stopped while sending is made to fail, `docker compose restart mailpit` puts it right.

### On pull requests

[`ci.yml`](.github/workflows/ci.yml) runs on every pull request and on `main` after a merge, on Node.js 26 and with the services from `compose.yaml`. It runs the formatting, lint and type checks, applies the migrations to a new database and compares them with `schema.prisma`, audits the dependencies, and runs both test suites. If a browser test fails, its trace and screenshots are attached to the run for 7 days.

## The scheduled job

A status email is stored when its update is posted and sent right after. `npm run job` queues the follow-up reminders owed today and sends whatever is still unsent; production runs it every 5 minutes, so locally run it by hand. It logs what it sent, failed and cancelled and the age of the oldest unsent email, and exits with an error only if the run itself fails.

## Layout

| Path          | Holds                                           |
| ------------- | ----------------------------------------------- |
| `src/app/`    | Next.js App Router pages and API route handlers |
| `src/server/` | Server-only code                                |
| `prisma/`     | Prisma schema, migrations and seed              |
| `tests/`      | Vitest tests                                    |
| `e2e/`        | Playwright tests                                |
| `docs/sdd/`   | Requirements, design, plans and feature specs   |
| `.claude/`    | Claude Code skills for this project             |

## Features

Each has a spec, design, plan, tasks and test cases in [docs/sdd/features](docs/sdd/features).

| ID  | Feature                                                            | Depends on |
| --- | ------------------------------------------------------------------ | ---------- |
| F01 | [Access and users](docs/sdd/features/access-and-users)             | –          |
| F02 | [Declare and organise](docs/sdd/features/declare-and-organise)     | F01        |
| F03 | [Live collaboration](docs/sdd/features/live-collaboration)         | F02        |
| F04 | [Current picture](docs/sdd/features/current-picture)               | F03        |
| F05 | [Status updates](docs/sdd/features/status-updates)                 | F04        |
| F06 | [Status emails](docs/sdd/features/status-emails)                   | F05        |
| F07 | [Resolve and postmortem](docs/sdd/features/resolve-and-postmortem) | F05        |
| F08 | [Follow-ups](docs/sdd/features/follow-ups)                         | F06, F07   |
| F09 | [Incident search](docs/sdd/features/incident-search)               | F07        |

## Documents

| Document                                                              | Covers                             |
| --------------------------------------------------------------------- | ---------------------------------- |
| [Problem statement](docs/sdd/problem-statement.md)                    | Problem, users, goals, scope       |
| [Requirements](docs/sdd/requirements.md)                              | `REQ` and `NFR` items              |
| [Architecture decisions](docs/sdd/architecture-decisions.md)          | `ADR` items                        |
| [Technical plan](docs/sdd/plan.md)                                    | Stack, data model, API, milestones |
| [Global design](docs/sdd/design.md) ([mock-up](docs/sdd/layout.html)) | Screens, patterns, tokens          |
| [Infrastructure plan](docs/sdd/infra-plan.md)                         | AWS, CI/CD, monitoring, backups    |
| [End-to-end test plan](docs/sdd/testing/e2e-plan.md)                  | Playwright scenarios               |
| [Project tasks](docs/sdd/tasks.md)                                    | Cross-feature `T` tasks            |

## Contributing

Work on a short-lived branch and open a pull request; never commit to `main`. The full rules are in the [PR guidelines](.claude/skills/pr-guidelines/SKILL.md). Guidance for Claude Code is in [CLAUDE.md](CLAUDE.md).
