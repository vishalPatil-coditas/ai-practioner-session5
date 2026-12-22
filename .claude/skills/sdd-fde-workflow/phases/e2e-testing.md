# 6. E2E testing

**Goal:** plan the end-to-end checks that prove the product works for its users.
**Needs:** `requirements.md`, `plan.md`; also `design.md` and `infra-plan.md` if they exist
**Creates:** `docs/sdd/testing/e2e-plan.md`

This is a plan. Write no test code here.

## Steps

1. List the critical user journeys, taking Must requirements first.
2. Write a few scenarios that cross the whole system. Leave single-feature detail to the test cases in phase 8.
3. Include the failures that matter most, such as lost access, bad input or an external service being down.
4. Use the project's existing E2E tool. If there is none, ask.

## Document outline

- **Approach:** tool, what is real and what is mocked, browsers or devices
- **Scenarios**

  | ID | Covers | Journey | Steps | Expected result | Priority |
  |---|---|---|---|---|---|
  | E2E-01 | REQ-01, REQ-03 | … | … | … | Must |

- **Test data:** how it is created and cleaned up
- **Environment and CI:** where and when the tests run
- **Entry and exit criteria**
- **Not covered:** requirements with no scenario, and why
- **Open questions**

**Done when:** every Must requirement has a scenario or a reason under "Not covered".
