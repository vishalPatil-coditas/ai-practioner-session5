# CLAUDE.md

Incident response web app: one Next.js 16 (App Router) app in TypeScript serving UI and API, with PostgreSQL 18 and Prisma 7. Setup is in [README.md](README.md).

**Current state:** all nine features (F01 to F09) are built and tested. CI checks every pull request ([ci.yml](.github/workflows/ci.yml)). Hosting is not built: there is no Dockerfile, infrastructure code, deploy pipeline or schedule for `npm run job` yet (T-07 to T-10 in [tasks.md](docs/sdd/tasks.md)). Check the code before assuming something is there.

## Commands

| Command                | Use                                                |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Development server on port 3000                    |
| `npm run lint`         | ESLint                                             |
| `npm run typecheck`    | Prisma generate, route typegen, `tsc --noEmit`     |
| `npm test`             | Vitest; one file: `npx vitest run tests/x.test.ts` |
| `npm run test:e2e`     | Playwright against a production build              |
| `npm run format:check` | Prettier (`npm run format` to fix)                 |
| `npm run build`        | Production build                                   |
| `npm run services:up`  | PostgreSQL and Mailpit through Docker Compose      |

Before saying a change is done, run `lint`, `typecheck`, `test` and `format:check`.

## Docs are the source of truth

- Read the feature's folder in `docs/sdd/features/<name>/` (spec, design, plan, tasks, test cases) before implementing it. Plans define shared interfaces that later features rely on.
- Build in dependency order: F01 access, F02 declare, F03 live collaboration, F04 current picture, F05 status updates, F06 status emails, F07 resolve and postmortem, F08 follow-ups, F09 search.
- Tick the box in `tasks.md` when a task is done. Name the IDs covered (`REQ`, `NFR`, `ADR`, `T`, `F01-T01`); never renumber or reuse one.
- If the code needs to differ from a doc, say so and ask before changing the doc.
- The workflow is in `.claude/skills/sdd-fde-workflow/`. It is user-invoked (`/sdd-fde-workflow`).

## Architecture rules

From [plan.md](docs/sdd/plan.md) and [architecture-decisions.md](docs/sdd/architecture-decisions.md). Apply them as code is added.

- Route handlers call domain services; only services write incident data. No Server Actions that write directly.
- A service checks the role, validates, checks the version and writes the change with its timeline entry in one transaction.
- Every page and API checks the session. Writes also check the role (viewers only read) and the `Origin` header.
- Separately edited items carry a `version`; a stale save returns 409 with the current value. Never use last-write-wins.
- `Incident.revision` rises on any change under the incident. Live updates poll it; no WebSockets or SSE.
- Errors share one JSON shape: 401, 403, 409, 422.
- Nothing deletes incidents or their children. Users are deactivated, not deleted.
- Practice incidents send no status or follow-up email. Email goes only to active users, through the outbox. Invite and reset links are sent directly, so tokens are never stored there.
- Never log passwords, tokens or incident text.
- Migrations are forward only and must work with the previous release: add first, remove later.

## UI rules

From [design.md](docs/sdd/design.md).

- Use the colour tokens in [globals.css](src/app/globals.css); themes follow the system setting.
- Controls a viewer may not use are removed, not disabled.
- Keep typed text on errors, conflicts and live updates. Colour is never the only signal.
- Free-text fields show "Do not paste passwords, keys or customer data."
- Screens work on phones: cards instead of tables below 640px, touch targets at least 40px.

## Code notes

- Import with `@/` for `src/`.
- Get the database client with `getDb()` from [db.ts](src/server/db.ts). Keep it lazy, so builds and imports need no environment variables.
- The Prisma client is generated into `src/generated/prisma` (gitignored; never edit). Import from `@/generated/prisma/client`.
- `/api/health` must not query the database.
- Tests live in `tests/` and match `*.test.ts` only, in a Node environment by default. Component tests start with `// @vitest-environment jsdom` and use `createElement`, because a `.tsx` test file is not picked up. All of them need PostgreSQL and Mailpit running. End-to-end tests are in `e2e/*.spec.ts`.
- Versions in `package.json` are pinned exactly; add new dependencies the same way, and add new environment variables to `.env.example`.
- The PostgreSQL 18 volume mounts at `/var/lib/postgresql`, not `.../data`.

## Git

Follow [pr-guidelines](.claude/skills/pr-guidelines/SKILL.md): branch `<type>/<short-name>`, commit `Area: what changed`, never commit to `main`.
