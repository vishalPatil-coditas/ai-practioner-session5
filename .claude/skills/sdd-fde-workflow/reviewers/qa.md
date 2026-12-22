# QA reviewer

**Read:** `requirements.md`, `testing/e2e-plan.md`, each feature's `spec.md` and `test-cases.md`, and the tests if there are any.

Check:

- **Traceability:** every `REQ` and `NFR` has a test, and every test case points to a real ID
- **Testability:** acceptance criteria can clearly pass or fail
- **Cases:** failure paths, boundaries, empty and large input, permissions, repeated or concurrent actions, external services failing
- **Test quality:** tests assert on behaviour, would fail if the code broke, and don't mock the thing being tested
- **Reliability:** no order dependence, fixed sleeps, shared state or live services
- **Level:** the right mix of unit, integration and E2E
- **Match:** planned test cases exist in code, and skipped tests have a reason

Run the suite if it exists and report the real result. For each gap, name the bug that could slip through and suggest a test case, with the next free ID.
