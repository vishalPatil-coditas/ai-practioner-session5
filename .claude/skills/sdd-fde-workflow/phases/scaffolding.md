# 7. Scaffolding

**Goal:** a clean project skeleton that installs, runs and passes its checks.
**Needs:** `plan.md`, `tasks.md`; also `design.md`, `infra-plan.md` and `testing/e2e-plan.md` if they exist
**Creates:** the project structure in the repo root

## Steps

1. Confirm the tech stack from `plan.md` and any existing files. If they disagree, ask.
2. Show the planned folder tree with one line per folder, and list any existing files it would touch. Ask before changing those.
3. Create the skeleton, using the stack's standard layout and official generator where that is simplest. Make sure a generator can't overwrite existing files.
4. Install dependencies, then run the build, lint, test and start commands. Fix what fails.
5. Tick off the finished items in `docs/sdd/tasks.md`.

## Include

- Manifest, lockfile, source and test folders
- Lint, format and test setup, with one smoke test
- An entry point that starts, such as a blank page or health check
- `.gitignore`, `.env.example` with no real values, and a short `README.md` with the commands

## Leave out

- Business logic, domain models, feature endpoints and feature screens
- Terraform, pipelines and deployment files, unless the user asks
- Empty folders and libraries kept "for later"
- `git init` and commits, unless the user asks

**Done when:** the commands in the README have been run. Report the actual result of each.
