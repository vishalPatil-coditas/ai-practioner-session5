# 10. Final validation

**Goal:** an honest answer to "is this ready to deliver?"
**Needs:** everything in `docs/sdd/`, plus the code and tests if they exist
**Creates:** `docs/sdd/final-validation.md`

Check and report only. Don't fix anything in this phase.

## Steps

1. **Requirement coverage.** Trace each `REQ` and `NFR` through feature, task, test case and code. Flag gaps, and flag IDs that are used but never defined.
2. **Architecture.** Compare the code with `plan.md` and the ADRs. List where they differ. With no code, check that the docs agree with each other.
3. **Testing.** Run the full suite and record the real result. Compare the tests with the test cases and the E2E plan. Anything not run counts as not verified.
4. **Risks.** Gather open risks, open questions, unticked tasks and known defects. Give each an impact and a next action.
5. **Readiness.** Give one verdict:
   - **Ready:** all Must requirements built and verified, no high risk open
   - **Ready with conditions:** list the conditions
   - **Not ready:** list the blockers

   If `implementation` was skipped, judge whether the specs are ready to hand over, and say that no software was validated.

## Document outline

- **Verdict:** with the reason in two or three sentences
- **Coverage**

  | Requirement | Priority | Feature | Tests | Status |
  |---|---|---|---|---|
  | REQ-01 | Must | F01 | F01-TC01, E2E-01 | verified / built, not tested / planned / missing |

- **Architecture findings**
- **Test results:** commands, counts, failures
- **Risks and open questions**
- **Before delivery:** a short ordered list

**Done when:** every requirement has a status backed by evidence. This is the last phase, so end with the verdict and the items to fix, not a next command.
