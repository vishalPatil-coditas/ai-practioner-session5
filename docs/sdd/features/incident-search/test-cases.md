# F09 Incident search: test cases

Related: [E2E-10 (search step), E2E-09](../../testing/e2e-plan.md). Criteria: [spec.md](spec.md).

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F09-TC01 | REQ-34; AC1 | integration | Search part of a resolved incident's title in another letter case | It and other matches only |
| F09-TC02 | REQ-34; AC2 | integration | Filter each severity | Only that severity |
| F09-TC03 | REQ-34, REQ-36; AC3 | integration | `practice` true, false and omitted | Only practice, only real, both |
| F09-TC04 | REQ-34; AC4 | integration | `status` open, resolved and omitted | Matching incidents only; both when omitted |
| F09-TC05 | REQ-34; AC5 | integration | All four together, with near matches that fail one condition each | Only the full match |
| F09-TC06 | REQ-34; AC7 | integration | Titles with `%`, `_`, `\` and quotes; search each, and with surrounding spaces; spaces only | Literal matches only; spaces only returns everything |
| F09-TC07 | REQ-34; AC8 | unit | Parse `severity=SEV4`, `status=closed`, `practice=yes`, a repeated value, `q` of 150 and 151 characters | 150 accepted; the rest invalid |
| F09-TC08 | REQ-34; AC8 | integration | The invalid values sent to the API, then used in the page URL | 422; the page shows results without that filter |
| F09-TC09 | REQ-34; AC6 | e2e | Search for something absent, then Clear | No-match message; full lists return |
| F09-TC10 | REQ-34; AC9 | e2e | Set filters, open a result, go Back, reload | Same controls and results |
| F09-TC11 | NFR-01; AC10 | e2e | With filters set and text being typed, another member resolves a match and adds a non-match | Change shows within 30 s; filters and text stay |
| F09-TC12 | REQ-34, NFR-04; AC11 | integration | Viewer searches; signed-out client sends the same request | Viewer 200; signed out 401 with no data |
| F09-TC13 | NFR-02; AC12 | integration | 5,000 seeded incidents; each filter and a title search | Each query well under 2 s and the plan can use the indexes |
| F09-TC14 | REQ-34, REQ-36; AC1, AC2, AC3 | e2e | E2E-10 search step: find the resolved incident by title, severity and type | Only matches shown, practice badged |
