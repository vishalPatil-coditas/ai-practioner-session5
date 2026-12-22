# 9. Implementation (optional)

**Goal:** build the planned features one by one, with real tests.
**Needs:** the feature's five docs, `plan.md`, `architecture-decisions.md`, `design.md` if there is a UI, and a scaffolded project
**Creates:** code and tests in the repo

## Choose what to build

- If the user named a feature (ID or folder name), build that one.
- Otherwise find the features with unticked tasks. If there is more than one, ask: only the next one in dependency order (recommended, easier to review) or all that remain, in order.

## For each feature

Finish one before starting the next.

1. Read its docs and the code it touches. Settle any open question that affects behaviour.
2. Work through `tasks.md` in order. Follow the code style already there and add nothing the spec doesn't ask for.
3. Write real tests for each task. They exercise the real code, assert on behaviour and carry the test case ID in the name. Mock only external systems. Never weaken or skip a test to make it pass.
4. Run the new tests, then the full suite, lint and build.
5. Review the change against [../reviewers/code.md](../reviewers/code.md) in this session. Fix high and medium findings, rerun the tests, and list what is left.
6. Tick a task only when its code is written and its tests pass.

If the spec turns out to be wrong or incomplete, stop and ask. Don't let the code and the docs drift apart.

Don't commit, push or deploy unless the user asks.

**Done when:** the chosen features' tasks are ticked and the full suite passes. Report the commands run and their real results, including failures.
