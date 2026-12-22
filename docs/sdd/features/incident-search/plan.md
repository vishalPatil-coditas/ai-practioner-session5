# F09 Incident search: build plan

[spec.md](spec.md), [design.md](design.md).

## Approach

Extend the F02 list query with validated, combinable conditions. The page reads them from the URL, so server rendering, client refresh and reload share one path.

## Files

| Path | Change |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/` | Indexes; `pg_trgm` extension |
| `src/server/incidents/` | Filter schema and list query |
| `src/app/api/incidents/` | Read the parameters |
| `src/app/(app)/incidents/` | Filter bar, URL state, empty and error states |
| `tests/`, `e2e/` | Vitest and Playwright |

## Dependencies

| From | Needs |
|---|---|
| F01 | Session check, validation |
| F02 | List route and S03 lists, badges |
| F03 | S03 refresh, which must pass the current parameters |
| F07 | A way to resolve incidents |

## Order

Indexes, query and API, filter bar, refresh, speed check, E2E.

## Risks

| Risk | Mitigation |
|---|---|
| `%` or `_` act as wildcards | Test against real PostgreSQL; escape in the service if Prisma does not |
| `CREATE EXTENSION` fails on RDS | The migrate task uses the database owner; check on staging first |
| Schema and migration drift check flags the trigram index | Declare it in `schema.prisma`, not only in SQL |
| Resolved list grows without paging | Indexed queries; see spec open question 2 |
