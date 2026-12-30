# F01 Access and users: spec

Covers REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, NFR-04, NFR-05. Depends on: none.

## Behaviour

- An admin invites a person by email as a member or viewer. The person opens the emailed link, enters their name, sets a password and signs in.
- Users sign in and out, and reset a forgotten password by email.
- An admin changes roles, resends invites and deactivates users.
- Every page and API checks the session. Writes also check the role, so viewers only read.
- Setup creates the first admin.

## Acceptance criteria

| # | Criterion | Covers |
|---|---|---|
| AC1 | An admin's invite of a new address as member or viewer creates an account with that role and emails a set-password link valid for 72 hours | REQ-01 |
| AC2 | The invitee enters a name and a password of at least 12 characters and can then sign in. The link works once; a used or expired link says it no longer works | REQ-01 |
| AC3 | Resending an invite emails a new 72-hour link and stops all earlier ones | REQ-01 |
| AC4 | A correct password signs the user in. Members and admins land on Incidents, viewers on Status | REQ-02 |
| AC5 | A wrong password, unknown address, deactivated account and unaccepted invite all get the same message and no session | REQ-02, REQ-04 |
| AC6 | A reset request gets the same response for any address. An active user gets a single-use link, valid for 1 hour, that sets a new password and ends their other sessions | REQ-03 |
| AC7 | A deactivated user's existing session is refused on the next request, they get no invite or reset email, their unused links stop working and their name is kept | REQ-04 |
| AC8 | Only admins can list, invite, change or deactivate users. An admin cannot change their own role or deactivate themselves | REQ-01, REQ-04 |
| AC9 | A role change applies on the user's next request | REQ-01, REQ-05 |
| AC10 | A viewer's request to any write that needs a member gets 403 and changes nothing. Edit controls are not rendered for viewers | REQ-05 |
| AC11 | Without a valid session, data APIs return 401 and signed-in pages redirect to sign-in, with no data | NFR-04 |
| AC12 | Passwords are stored only as salted hashes. Session cookies are HttpOnly and SameSite, and Secure over HTTPS. Production refuses a non-HTTPS app address | NFR-05 |
| AC13 | After 5 failed sign-ins in a minute from one address, further attempts get "Too many attempts". Successful sign-ins are not counted | NFR-05 |
| AC14 | A write whose `Origin` is missing or not the app's is refused | NFR-04 |
| AC15 | Only the auth endpoints in [design.md](design.md#api) are reachable: no public sign-up, no user deletion, no direct admin endpoints | NFR-04, NFR-05 |
| AC16 | Setup creates one admin; running it again creates nothing | REQ-01 |

## Business rules

| Rule | Detail |
|---|---|
| Roles | `admin`, `member`, `viewer`. "Member" permissions include admins |
| Active user | Not deactivated and has accepted the invite. Active member: active with role admin or member |
| Email address | Trimmed and compared in lower case; one account per address |
| Users | Deactivated, never deleted |

## Errors and edge cases

| Case | Behaviour |
|---|---|
| Invite an address that already has an account, including a deactivated one | 422 on `email`; nothing sent |
| Invite or resend email fails to send | Account is kept; the admin is told to resend |
| Reset requested for an unaccepted invite | Same response; no email (the admin resends the invite) |
| Two admins demote or deactivate each other at once | One is refused; at least one active admin remains |

## Out of scope

Reactivating a user ([design.md open question 3](../../design.md#open-questions)), changing name, email or password while signed in, single sign-on, multi-factor sign-in, deleting accounts. Status-email preference is F06.

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | Who provides a user's name? The invite takes only email and role | The invitee, on the set-password screen |
| 2 | Can an admin invite another admin? | No. Invite as member or viewer, then change the role |
| 3 | Does an invited person who has not accepted count as a member who can hold roles or get email? | No |
| 4 | How long does a session last? | 7 days, extended while in use (Better Auth default) |
| 5 | Is the failed sign-in limit per client address or per account? | Per client address, so nobody can lock out another user |

All five defaults were confirmed on 2026-12-29.
