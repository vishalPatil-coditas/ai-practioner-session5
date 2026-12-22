---
name: sdd-fde-workflow
description: Spec-driven development workflow for forward-deployed engineering (FDE) work. Runs one phase at a time, from problem discovery to final validation, plus on-demand UX, security, QA and code reviews. Docs live in docs/sdd/.
argument-hint: "[phase | review <ux|security|qa|code>] [extra context]"
disable-model-invocation: true
---

# SDD + FDE workflow

Arguments: `$ARGUMENTS`

## Route

The first word picks **one** file. Read that file and follow it. Open another only if it tells you to.

| # | Phase | Instructions | Creates (in `docs/sdd/` unless noted) |
|---|---|---|---|
| – | *(no argument)* | [status.md](status.md) | nothing; reports progress and the next step |
| 1 | `problem-discovery` | [phases/problem-discovery.md](phases/problem-discovery.md) | `problem-statement.md` |
| 2 | `requirements` | [phases/requirements.md](phases/requirements.md) | `requirements.md` |
| 3 | `architecture` | [phases/architecture.md](phases/architecture.md) | `plan.md`, `tasks.md`, `architecture-decisions.md` |
| 4 | `global-design` | [phases/global-design.md](phases/global-design.md) | `design.md`, `layout.html` |
| 5 | `infrastructure` | [phases/infrastructure.md](phases/infrastructure.md) | `infra-plan.md` |
| 6 | `e2e-testing` | [phases/e2e-testing.md](phases/e2e-testing.md) | `testing/e2e-plan.md` |
| 7 | `scaffolding` | [phases/scaffolding.md](phases/scaffolding.md) | project skeleton in the repo root |
| 8 | `feature-planning` | [phases/feature-planning.md](phases/feature-planning.md) | five docs in `features/<feature-name>/` |
| 9 | `implementation` *(optional)* | [phases/implementation.md](phases/implementation.md) | code and tests in the repo |
| 10 | `final-validation` | [phases/final-validation.md](phases/final-validation.md) | `final-validation.md` |
| – | `review ux` | [reviewers/ux.md](reviewers/ux.md) | nothing; findings in chat |
| – | `review security` | [reviewers/security.md](reviewers/security.md) | nothing; findings in chat |
| – | `review qa` | [reviewers/qa.md](reviewers/qa.md) | nothing; findings in chat |
| – | `review code` | [reviewers/code.md](reviewers/code.md) | nothing; findings in chat |

- A phase number works in place of its name. Text after the phase is extra context, such as a path to a brief or a feature name.
- `review` with no type: ask which one. Anything else unrecognised: list the valid options and stop.

## Rules for every phase

1. **Read first.** Read the existing docs in `docs/sdd/` before starting; under `features/`, only those the phase needs. If a doc listed under "Needs" is missing, say so and ask whether to run that phase first (recommended) or go on without it.
2. **Never overwrite silently.** If an output file exists, read it, then ask: update it in place (recommended), replace it, or leave it. If an earlier doc turns out to be wrong, say so and ask before changing it.
3. **Don't guess business requirements.** If one is unclear, ask. If the user can't answer yet, record it under "Open questions" in the doc. Choose sensible defaults for minor technical details and mention them.
4. **How to ask.** Use the AskUserQuestion tool with 2–4 options. Put the recommended one first, labelled "(Recommended)", with a one-line reason. The user can always type their own answer. If the tool isn't available, ask the same way in chat and wait.
5. **Tech stack.** Use what the project already has (manifests, lockfiles, source, `plan.md`). If there is none, ask.
6. **IDs.** Use the scheme below. Never renumber or reuse an ID. Every item names the IDs it covers.
7. **Keep docs short.** Prefer tables and bullets. Leave out sections that have nothing to say. Link to another doc instead of repeating it.
8. **Stop at the end.** Finish with a short summary, the files written, any open questions and the command for the next phase. Do not start that phase.

| Item | ID | Points back to |
|---|---|---|
| Goal | `G1` | – |
| Requirement / non-functional requirement | `REQ-01` / `NFR-01` | a goal in the problem statement |
| Architecture decision | `ADR-01` | `REQ` / `NFR` |
| Project-level task | `T-01` | `REQ` / `NFR` / `ADR` |
| End-to-end scenario | `E2E-01` | `REQ` / `NFR` |
| Feature | `F01` | `REQ` / `NFR` |
| Feature task / test case | `F01-T01` / `F01-TC01` | `REQ` / `NFR` |

## Rules for reviews

- Run a reviewer only when the user asks for it. The one exception is `implementation`, which uses the code checklist as part of the phase.
- Review what the user names. Otherwise review the code if there is any, or the docs if there isn't.
- Report only; fix nothing until asked. List findings most severe first: severity (high / medium / low), location, the problem, the suggested fix, and related IDs. Say what was not checked. If there are no findings, say so.
- Run in this session by default. If the user asks for a subagent, start one with the Agent tool (`model: sonnet` unless told otherwise). Give it the path to the reviewer file, the target, the relevant docs and these review rules, but not your own opinion of the work. Then relay its findings.
