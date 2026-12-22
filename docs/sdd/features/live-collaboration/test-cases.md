# F03 Live collaboration: test cases

"Unit" includes component tests in jsdom.

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F03-TC01 | NFR-01, AC12 | integration | Read an incident's token, change the incident, read again; then an unknown ID | Token rises; 404; `no-store` |
| F03-TC02 | NFR-01, AC2, AC12 | integration | List token before and after a declare and a change | Differs each time; response holds only the token |
| F03-TC03 | NFR-01, AC12 | integration | Signed out calls both; viewer calls both | 401; 200 |
| F03-TC04 | NFR-01, AC3 | unit | Poller with fake timers: same token, then new token, then a refresh that does not apply | No refresh; refresh; refresh again |
| F03-TC05 | NFR-01, AC3 | unit | Tab becomes visible, browser comes online | Immediate check; never two in flight |
| F03-TC06 | NFR-01, AC5 | unit | One failure; second; offline event; success; 5-second time-out | Live; not updating; not updating at once; live; counts as failure |
| F03-TC07 | NFR-01, AC1, AC2 | e2e | One member changes severity and declares another incident while a viewer has S05 and S03 open (E2E-06, severity part) | Both appear within 30 seconds without reload |
| F03-TC08 | NFR-01, AC5 | e2e | Block the network, then restore it (E2E-15, banner part) | Banner and indicator, then both clear |
| F03-TC09 | NFR-01, NFR-03, AC4 | unit | Field being edited with focus; new server value and version arrive | Text, focus and editor unchanged |
| F03-TC10 | NFR-03, AC6 | unit | Select save returns 409; then Use mine | Both values shown; resent with the new version; saved |
| F03-TC11 | NFR-03, AC6 | unit | Conflict, Keep theirs; and a second conflict after Use mine | Newer value shown, nothing sent; choice shown again |
| F03-TC12 | NFR-03, AC7 | unit | Text save returns 409; edit and Save mine | Newer text above; edited text sent with the new version |
| F03-TC13 | NFR-03, AC7 | unit | Text conflict, Discard mine | Newer text shown; draft cleared |
| F03-TC14 | NFR-03, AC8 | unit | Begin editing or choosing at version 3; page updates to 4; save | Sends 3 |
| F03-TC15 | NFR-03, AC9 | unit | Type, unmount, mount again; save; discard | Text restored with its version; cleared after save or discard |
| F03-TC16 | NFR-03, AC9 | unit | Cancel with changed and unchanged text; unload with and without a draft | Asks only when changed; warns only with a draft |
| F03-TC17 | NFR-03, AC9 | e2e | Declare title typed, sign out, sign in as the same and another user | No draft either time |
| F03-TC18 | NFR-03, AC10 | unit | `safeNextPath` with `/incidents/1`, `//evil`, `/\evil`, `https://evil`, null | Only the first is followed; others use the landing page |
| F03-TC19 | NFR-03, AC10 | e2e | Type a declare title, expire the session, submit; sign in (E2E-15) | Back on the page with the title; no unload prompt |
| F03-TC20 | NFR-03, AC10 | e2e | Signed out, open an incident link and sign in | Lands on that incident |
| F03-TC21 | NFR-03, AC11 | unit | Save fails with network, 500 and 403 | Input kept; Retry for the first two; role message for 403 |
| F03-TC22 | NFR-03, AC11 | unit | Retry returns 409 whose current value equals mine | Treated as saved |
| F03-TC23 | NFR-03, AC13 | unit | Save returns `incident_resolved`; field becomes read-only | Message; text shown with Discard |
| F03-TC24 | NFR-03, AC6 | e2e | E2E-07 severity part: two members change severity; repeat for Use mine and Keep theirs | Second is warned; each choice behaves as named |
| F03-TC25 | NFR-03, AC6 | e2e | Lead and owner changed by two members | Same choice appears |
