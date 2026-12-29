# Incident Response

A web app where an engineering team runs a production incident in one place: who is doing what, what is known to be broken, what has been tried, status updates, and the postmortem and follow-ups afterwards. It is for internal use by one team, and is hosted apart from the production systems it covers.

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL 18 and Prisma 7.

## Plan

The whole plan is in the [docs](docs) folder, under [docs/sdd](docs/sdd). It is the source of truth, so read the relevant part before building anything.

- **Project-wide:** the problem statement, requirements, architecture decisions, technical plan, design, infrastructure plan, tasks and test plan, listed under [Documents](#documents).
- **Feature-wise:** each feature has its own folder, `docs/sdd/features/<name>/`, with `spec.md`, `design.md`, `plan.md`, `tasks.md` and `test-cases.md`. The [Features](#features) table lists them.

## Status

The design and feature plans are written. F01 (access and users) is built: invites, sign-in, password reset, roles and user management. F02 (declare and organise) is built: declaring an incident, its severity and roles, the timeline, and the open and resolved lists. The Status page is a placeholder until F05. CI and infrastructure are planned but not set up.

## Needs

- Node.js 26 (see `.nvmrc`); 24 also works
- Docker, for the local database and mail catcher

## Set up

```sh
npm ci
cp .env.example .env
npm run services:up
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

The tests use their own databases, `incident_response_test` and `incident_response_e2e_test`, which are created on the first run and emptied by the tests. For the end-to-end tests, install the browsers once with `npx playwright install chromium webkit`. The full end-to-end run needs a mail catcher with failure injection enabled, as `compose.yaml` sets it (`MP_ENABLE_CHAOS`); after changing that file, run `npm run services:up` again. One test makes sending fail, so it runs last and alone.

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
