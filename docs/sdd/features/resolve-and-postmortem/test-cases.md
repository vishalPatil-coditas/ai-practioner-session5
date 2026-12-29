# F07 Resolve and postmortem: test cases

Related: [E2E-10, E2E-13 (export), E2E-09](../../testing/e2e-plan.md). Criteria: [spec.md](spec.md).

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F07-TC01 | REQ-25; AC1 | integration | A member resolves an open incident | Status resolved, `resolvedAt` set; absent from the open list, present in the resolved list |
| F07-TC02 | REQ-21, REQ-24; AC1 | integration | An overdue SEV1 is resolved; status and overdue reads are called | Status lists it as resolved; no overdue prompt |
| F07-TC03 | REQ-19; AC2, AC18 | integration | Resolve, then reopen | One timeline entry each with actor and time; `revision` rises each time |
| F07-TC04 | REQ-25; AC3 | integration | Resolve twice in turn, and two resolves at once | One succeeds, the other 409 `incident_resolved`; `resolvedAt` unchanged; one entry |
| F07-TC05 | REQ-25, REQ-26; AC4 | e2e | Cancel then confirm Resolve with an open action; then Reopen | Cancel changes nothing; no extra warning; Resolve lands on the postmortem |
| F07-TC06 | REQ-26, REQ-24; AC5 | integration | Reopen a resolved SEV2 with attempts, actions, updates and written sections | Open, `resolvedAt` null, `majorSince` is the reopen time, all records unchanged |
| F07-TC07 | REQ-26; AC5 | integration | Reopen a resolved SEV3 | `majorSince` stays empty |
| F07-TC08 | REQ-26; AC6 | integration | Reopen an open incident | 409 `incident_open`; nothing changes |
| F07-TC09 | REQ-25, REQ-05; AC7 | integration | Call every incident write route (severity, lead, comms owner, impact, understanding, attempt add and change, action add and change, note, status update) on a resolved incident | Each 409 `incident_resolved`; no rows and no `revision` change |
| F07-TC10 | REQ-25; AC7 | integration | An incident write waits on the row while a resolve commits | The write is refused |
| F07-TC11 | REQ-25, REQ-26; AC8 | e2e | Member opens a resolved incident | No edit controls except Reopen; postmortem link works; after Reopen, controls return and the link still works |
| F07-TC12 | NFR-03; AC8 | e2e | B is typing impact; A resolves | B's text stays with the resolved message; it can be saved after a reopen |
| F07-TC13 | REQ-27; AC9 | integration | First resolve of a filled incident | One postmortem, four empty sections; the read returns every fact listed in AC9 |
| F07-TC14 | REQ-27; AC9 | integration | Read and export before any resolve, and for an unknown id | 404 |
| F07-TC15 | REQ-27; AC10 | unit | Duration for: resolved after seconds, after more than a day, reopened | Measured from declaration to latest resolution; null while open |
| F07-TC16 | REQ-27; AC10 | integration | Reopen, change severity and impact, resolve again | Facts and duration show the new values |
| F07-TC17 | REQ-28; AC11 | integration | Member saves a section | Persists; version up by one; editor recorded; `revision` up; no timeline entry |
| F07-TC18 | REQ-28; AC11, AC15 | integration | Bodies of 0, 20,000 and 20,001 characters; two fields; unknown field; no version | 0 and 20,000 saved; the rest 422 |
| F07-TC19 | REQ-28; AC12 | integration | Write sections, reopen, resolve | Same bodies and versions; still one postmortem |
| F07-TC20 | NFR-03; AC13 | integration | Two saves of one section from the same version; then saves of two different sections | Second is 409 with `current`; different sections both succeed |
| F07-TC21 | REQ-05; AC14 | integration | Viewer calls resolve, reopen, section save, read and export | Writes 403 and nothing changes; read and export 200 |
| F07-TC22 | NFR-04; AC14 | integration | All five routes without a session; a write with a foreign `Origin` | 401 with no data; 403 |
| F07-TC23 | NFR-06; AC15 | e2e | Edit each section and type HTML | Warning shown; text displays literally |
| F07-TC24 | REQ-35; AC15, AC16 | unit | Render a filled and an empty postmortem, with Markdown and HTML characters in text | All headings present; empty markers; text escaped; only http(s) links |
| F07-TC25 | REQ-35; AC16 | integration | Export an incident titled with quotes, a line break and non-ASCII letters | Markdown content type, safe attachment filename, content matches the read |
| F07-TC26 | REQ-36; AC17 | integration | Export a practice and a real incident | Only practice is marked `[PRACTICE]` |
| F07-TC27 | REQ-36; AC17 | e2e | Open a practice postmortem (E2E-13) | Practice badge shown; downloaded file is marked |
| F07-TC28 | NFR-01; AC18 | e2e | Two members on the postmortem; one saves while the other edits a different section; then reopens | Change appears within 30 s; the open editor is not overwritten; status updates |
| F07-TC29 | NFR-08; AC19 | integration | DELETE on the postmortem and sections routes | 405; records remain |
| F07-TC30 | REQ-25 to 28, REQ-35; AC1, AC9, AC11, AC12, AC16 | e2e | E2E-10 without its search step: resolve, write, export, reopen, resolve | As E2E-10 |
