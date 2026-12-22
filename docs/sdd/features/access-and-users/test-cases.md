# F01 Access and users: test cases

| ID | Covers | Type | Given / when | Expected |
|---|---|---|---|---|
| F01-TC01 | REQ-01, AC1 | integration | Admin invites a new address as member, another as viewer | 201; accounts have those roles; each gets one email with a link expiring in 72 hours |
| F01-TC02 | REQ-01, AC1 | integration | Invite with a bad address, role `admin`, or an address already used (also in other case, or deactivated) | 422 with the field; no account or email |
| F01-TC03 | REQ-01, AC2 | integration | Invitee submits token, name and a 12-character password, then signs in | 200; name saved; sign-in works |
| F01-TC04 | REQ-01, AC2 | integration | Password of 11 or 129 characters, or empty name | 422; link stays usable |
| F01-TC05 | REQ-01, AC2 | integration | Token reused, expired (just past 72 hours) or made up | 422 on `token`; password unchanged |
| F01-TC06 | REQ-01, AC3 | integration | Admin resends; old then new link is used | Old refused; new works |
| F01-TC07 | REQ-01, AC1 | integration | Mail transport fails during invite | 201 with `emailSent:false`; account is `invited`; resend later works |
| F01-TC08 | REQ-02, AC4 | unit | `landingPath` for each role | admin and member `/incidents`; viewer `/status` |
| F01-TC09 | REQ-02, REQ-04, AC5 | integration | Sign in with wrong password, unknown address, deactivated account, unaccepted invite | No session; the screen shows one message for all |
| F01-TC10 | REQ-03, AC6 | integration | Reset requested for an active, unknown, deactivated and invited address | Same status and body; only the active user gets an email |
| F01-TC11 | REQ-03, AC6 | integration | Reset link used with a new password while two sessions exist | New password works, old does not; both sessions refused; link refused a second time |
| F01-TC12 | REQ-03, AC6 | integration | Reset link used just after 1 hour | 422 on `token` |
| F01-TC13 | REQ-04, AC7 | integration | Admin deactivates a signed-in user who has an unused reset link; user calls an API, signs in, uses the link | 401; refused; refused. Name unchanged |
| F01-TC14 | REQ-04, AC8 | integration | Member, viewer and signed-out call `GET`, `POST`, `PATCH` users | 403, 403, 401; nothing changes |
| F01-TC15 | REQ-04, AC8 | integration | Admin changes own role or deactivates self; `{active:true}` on a deactivated user | 422; unchanged |
| F01-TC16 | REQ-04, AC8 | integration | Two admins deactivate each other concurrently | One succeeds; one active admin remains |
| F01-TC17 | REQ-05, AC9 | integration | Admin changes a signed-in member to viewer; that session calls a member-only test route | 403 on the next request |
| F01-TC18 | REQ-05, AC10 | integration | Test route built with `apiRoute({role:"member"})` called by viewer, member, admin | 403 with no side effect; 200; 200 |
| F01-TC19 | REQ-05, AC10 | unit | `hasRole` and `assertRole` for every role and level | "member" includes admin; viewer fails both |
| F01-TC20 | NFR-04, AC11 | integration | No cookie, a forged cookie and an expired session call a protected route | 401 `unauthorized`; no data |
| F01-TC21 | NFR-04, AC11 | e2e | Signed-out visitor opens `/incidents`, `/status`, `/users`, `/account` (E2E-09) | Sign-in page; none of the page's data |
| F01-TC22 | NFR-05, AC12 | integration | Read the stored account after setting a password | Salted hash, not the password; two users with one password differ |
| F01-TC23 | NFR-05, AC12 | unit | Config with an HTTPS and an HTTP localhost `APP_URL`; production with a remote HTTP one | Cookies HttpOnly, SameSite, Secure only for HTTPS; production start fails |
| F01-TC24 | NFR-05, AC13 | integration | 5 failures, then the correct password; after the window; another address | 6th is 429; works later; other address unaffected |
| F01-TC25 | NFR-05, AC13 | integration | 10 successful sign-ins; 20 parallel wrong ones; a spoofed first `X-Forwarded-For` entry | All succeed; at most 5 reach the password check; spoofing does not reset the count |
| F01-TC26 | NFR-04, AC14 | integration | Write with foreign or missing `Origin`; `GET` without one | 403 and no change; `GET` allowed |
| F01-TC27 | NFR-04, NFR-05, AC15 | integration | Call sign-up, update-user, delete-user and `admin/*` endpoints as an admin | 404; nothing changes |
| F01-TC28 | REQ-01, AC16 | integration | Seed run twice on an empty database, with and without a password | One admin; second run changes nothing; without a password an invite is emailed |
| F01-TC29 | REQ-01, REQ-02, AC1, AC2, AC4 | e2e | E2E-01: invite a member and a viewer, both join and sign in, reopen a link | Correct landing pages; used link refused |
| F01-TC30 | REQ-02, REQ-03, NFR-05, AC5, AC6, AC13 | e2e | E2E-02 with its own `X-Forwarded-For` | As in the plan, including "Too many attempts" |
| F01-TC31 | REQ-04, AC7 | e2e | E2E-03. No incident writes exist yet: the second user is an admin and the "save" is an invite. F02 and F04 swap in incident writes | Save and sign-in refused |
| F01-TC32 | REQ-04, AC8, AC9 | e2e | Admin uses S09 on a phone width: invite, resend, change role, deactivate with confirm | States update; own row has no actions |
| F01-TC33 | REQ-05, AC10 | e2e | Viewer signed in | No Users link; `/users` redirects; `/account` offers sign out |
