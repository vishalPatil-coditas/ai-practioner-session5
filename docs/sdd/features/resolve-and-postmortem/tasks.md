# F07 Resolve and postmortem: tasks

- [ ] F07-T01 Add `Postmortem` and `PostmortemSection` models and the migration (covers REQ-27, NFR-08; tests F07-TC13)
- [ ] F07-T02 Check that every earlier write route is refused on a resolved incident through F02's `requireOpen` default, including a write racing a resolve (covers REQ-25, REQ-05; tests F07-TC09, F07-TC10)
- [ ] F07-T03 Add resolve service and route, creating the draft on first resolve (covers REQ-25, REQ-27, REQ-19; tests F07-TC01, F07-TC02, F07-TC03, F07-TC04, F07-TC13)
- [ ] F07-T04 Add reopen service and route, restarting `majorSince` for major incidents (covers REQ-26, REQ-19, REQ-24; tests F07-TC03, F07-TC06, F07-TC07, F07-TC08)
- [ ] F07-T05 Add the postmortem read with live facts and duration (covers REQ-27; tests F07-TC13, F07-TC14, F07-TC15, F07-TC16)
- [ ] F07-T06 Add section save with validation and version check, no delete route (covers REQ-28, NFR-03, NFR-08; tests F07-TC17, F07-TC18, F07-TC19, F07-TC20, F07-TC29)
- [ ] F07-T07 Add the Markdown renderer and export route (covers REQ-35, REQ-36; tests F07-TC24, F07-TC25, F07-TC26)
- [ ] F07-T08 Apply session, role and Origin checks to the five routes (covers REQ-05, NFR-04; tests F07-TC21, F07-TC22)
- [ ] F07-T09 Add Resolve and Reopen, confirm dialogs, the read-only view and kept drafts on S05 (covers REQ-25, REQ-26, NFR-03; tests F07-TC05, F07-TC11, F07-TC12)
- [ ] F07-T10 Build S06 facts, section editors with the secrets warning, practice badge and export button (covers REQ-27, REQ-28, REQ-35, REQ-36, NFR-06; tests F07-TC23, F07-TC27)
- [ ] F07-T11 Add polling and freshness to S06 (covers NFR-01; tests F07-TC28)
- [ ] F07-T12 Write E2E-10 (without search), the export step of E2E-13, and add the new routes to E2E-09 (covers REQ-25, REQ-26, REQ-27, REQ-28, REQ-35; tests F07-TC27, F07-TC30, F07-TC21)
