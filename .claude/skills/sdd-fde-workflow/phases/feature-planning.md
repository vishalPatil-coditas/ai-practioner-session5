# 8. Feature planning

**Goal:** split the product into features and plan each one well enough to build.
**Needs:** `requirements.md`, `plan.md`, `architecture-decisions.md`; also `design.md`, `testing/e2e-plan.md` and the scaffolded code if they exist
**Creates:** `docs/sdd/features/<feature-name>/` with `spec.md`, `design.md`, `plan.md`, `test-cases.md` and `tasks.md`

## Step A: agree the feature list

Write no files yet. Show every feature in one table:

| ID | Feature | Folder name | What the user gets | Covers | Depends on |
|---|---|---|---|---|---|
| F01 | … | `kebab-case` | … | REQ-01, REQ-02 | – |

- Order the features so each can be built after the ones it depends on.
- List any `REQ` or `NFR` that no feature covers.
- If feature folders already exist, keep their IDs and mark them as planned.

Then ask the user to approve the list or change it. Repeat until they approve.

## Step B: write the docs

After approval, continue in the same session without being asked again. Plan **every** approved feature, one at a time, in this order. Pause only for an unclear business requirement or an existing file.

1. **spec.md**, what it does: title with feature ID, IDs covered, behaviour, acceptance criteria, business rules, errors and edge cases, out of scope, open questions
2. **design.md**, how it looks and fits together: screens and states, API and data changes, validation. Link to the global design and note only the differences.
3. **plan.md**, how to build it: approach, files or modules affected, dependencies, order, risks
4. **test-cases.md**

   | ID | Covers | Type | Given / when | Expected |
   |---|---|---|---|---|
   | F01-TC01 | REQ-01 | unit | … | … |

   Include success, failure and boundary cases. Link related `E2E` IDs.
5. **tasks.md**: small tasks in build order, each with its tests
   - `- [ ] F01-T01 <task> (covers REQ-01; tests F01-TC01, F01-TC02)`

**Done when:** every approved feature has all five docs, every acceptance criterion has a test case, and every test case belongs to a task. Report the number of features, tasks and test cases, plus any uncovered requirements.
