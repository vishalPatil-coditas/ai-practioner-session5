# Status

Read-only. Create and change nothing.

1. List the files under `docs/sdd/`, and check the repo root for a project manifest or source folder.
2. Judge each phase. Look inside a doc only where the table needs it.

| Phase | Done when |
|---|---|
| 1–6 | every file the phase creates exists (`layout.html` isn't needed if `design.md` says there is no UI) |
| 7 `scaffolding` | the repo root has a manifest and a source folder |
| 8 `feature-planning` | at least one folder in `features/`, and each has all five docs |
| 9 `implementation` (optional) | every box in each feature's `tasks.md` is ticked |
| 10 `final-validation` | `final-validation.md` exists |

3. Reply with:
   - a table of phase, state (done / partial / not started) and existing docs; for partial, name what is missing
   - open questions still listed in the docs, if any
   - **Next:** the first phase that isn't done, as a command to copy. After phase 8, offer both `implementation` (optional) and `final-validation`.

A file existing doesn't prove it is finished. If a doc is empty or a stub, mark the phase partial.
