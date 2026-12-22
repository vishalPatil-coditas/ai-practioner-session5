# 2. Requirements

**Goal:** turn the problem into requirements that can be tested.
**Needs:** `problem-statement.md`
**Creates:** `docs/sdd/requirements.md`

## Steps

1. Derive requirements from the goals. Each one links to a goal; if it can't, ask whether it belongs.
2. Write each as one observable behaviour. Split anything joined by "and".
3. Give each a priority (Must / Should / Could) and acceptance criteria that someone could pass or fail.
4. Add non-functional requirements only where they matter here: performance, security, privacy, accessibility, availability, cost. Use numbers the user has given or confirmed.
5. Ask about vague words ("fast", "secure", "easy"), conflicting requirements, and unclear roles, limits or edge cases.

## Document outline

- **Functional requirements**

  | ID | Requirement | Goal | Priority | Acceptance criteria |
  |---|---|---|---|---|
  | REQ-01 | … | G1 | Must | Given … when … then … |

- **Non-functional requirements:** same table, with `NFR-01` and a measurable target
- **Business rules and data:** only what the requirements rely on
- **Out of scope**
- **Open questions:** with the IDs they affect

**Done when:** every goal has at least one requirement, and every Must has testable criteria.
