---
name: pr-guidelines
description: Pull request guidelines for this project - branch names, commit messages, PR size, title, description, pre-PR checks and responding to review. Use when creating a branch or commit for a PR, writing or checking a PR description, opening a PR, or answering review comments.
argument-hint: "[check | draft | open] [base branch]"
---

# PR guidelines

Arguments: `$ARGUMENTS`

| Command | What to do |
|---|---|
| `check` | Compare the branch with these rules and report problems. Change nothing. |
| `draft` *(default when run with no argument)* | Do `check`, then write the title and description in chat. |
| `open` | Do `draft`, show it, and ask before pushing the branch and opening the PR. |

If this was loaded while doing other work, just follow the rules below. If there is no git repository or no change to review, say so and stop.

## Rules

**Branch**
- Short-lived, taken from the latest default branch. Never commit straight to the default branch.
- Named `<type>/<short-name>`: `feat`, `fix`, `docs`, `design`, `test`, `chore`. Example: `feat/visitor-check-in`.

**Size**
- One purpose per PR, normally one feature or part of one. Keep refactors and formatting separate from behaviour changes.
- Aim for under about 400 changed lines, not counting lockfiles and generated files. If it's larger, suggest a way to split it or explain in the PR why it can't be split.

**Commits and title**
- `Area: what changed`, in the imperative, 72 characters or fewer. Example: `Gate: refresh search results after check-in`.
- Use the feature ID as the area when there is one: `F01: add visitor check-in`.
- Commit with `--no-verify`. Because that skips the hooks, run lint and tests yourself first.
- No AI attribution in commits or PR text: no `Co-Authored-By`, no "Generated with".

**Description**
- Use the repo's own PR template if it has one (`.github/pull_request_template.md`). Otherwise use [template.md](template.md).
- Say why, not only what. Link the IDs covered (`REQ-01`, `F01-T01`).
- Describe the whole diff against the base branch, not just the last commit.
- Give only real test results. If something wasn't run, write "not run" and why.

## Before opening

1. Read the full diff: `git diff <base>...HEAD`. Also check for uncommitted files that should be included.
2. Look for secrets, `.env` files, debug output, commented-out code and unrelated changes. If you find a secret, stop and tell the user where it is without printing it.
3. Run the project's lint, type check, tests and build. A failure means the PR isn't ready, or it's opened as a draft with the failure stated.
4. Check that tests cover the changed behaviour, and that the docs and `tasks.md` ticks match the code.
5. Call out breaking changes, migrations, new environment variables and new dependencies.
6. Name the reviews that apply, but run them only if the user asks:

| Review | Applies when |
|---|---|
| `/sdd-fde-workflow review code` | any code change |
| `/sdd-fde-workflow review security` | auth, routes, data access, logging, uploads, secrets, infrastructure |
| `/sdd-fde-workflow review ux` | a screen or user flow changes |
| `/sdd-fde-workflow review qa` | tests or acceptance criteria change |

## During review

- Answer every comment with the fix made or the reason for not making it. Ask the user before replying on their behalf.
- Push fixes as new commits, so reviewers can see what changed. Don't force-push once review has started.
- If a comment changes a requirement, update the spec too.
- Merge only when checks pass, comments are settled and the user says so. Then delete the branch.
