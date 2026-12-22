# F06 Status emails: design

Follows the [global design](../../design.md#emails) and [ADR-08](../../architecture-decisions.md#adr-08-email-through-an-outbox-ses-and-a-scheduled-task). Only the additions and differences are here.

## Screens and states

| Where | Content | States |
|---|---|---|
| S10 Account | Checkbox **Email me status updates**, saves on change | saving, "Saved", error with Retry and the saved value restored |
| S05 composer | Button label by incident: **Post and email subscribers** or **Post (no email: practice)** | as F05 |

## Email (plain text)

```
Subject: [SEV1] <title>: status update

SEV1: <title>

<update text>

Open the incident: <app address>/incidents/<id>
Turn status emails off: <app address>/account
```

The app address is the setting F01 uses for invite links.

## Data

| Change | Fields |
|---|---|
| `User` (F01 model) | `statusEmails` boolean, default true |
| New `EmailDelivery` | id, userId, incidentId, kind (`status_update`; F08 adds its own), dedupeKey (unique), subject, body, attempts, claimedUntil, sentAt, cancelledAt, createdAt |
| Index | `EmailDelivery(sentAt, cancelledAt, createdAt)` |

Rows are never deleted.

## API

| Method and path | Who | Body / returns | Errors |
|---|---|---|---|
| `GET /api/me/preferences` | any signed-in | `{statusEmails}` | 401 |
| `PATCH /api/me/preferences` | any signed-in, own only | `{statusEmails: boolean}` | 401, 403 bad `Origin`, 422 |

The user comes from the session only. This PATCH sends no version: one owner, one switch, so last write wins. It is the one write a viewer may make, as it changes nothing about an incident.

## Sending

| Step | Rule |
|---|---|
| Queue | Inside F05's post transaction: one row per subscriber, duplicates skipped by `dedupeKey`. Nothing for a practice incident |
| First send | After the response, for the rows just queued |
| Claim | A sender sets `claimedUntil` (now + 2 minutes) only on an unsent, uncancelled, unclaimed row, and counts the attempt. Only the winner sends |
| Recheck | Before every send: user active and accepted, setting on (status kind only), incident not practice, address allowed, plus any "still wanted" check the kind adds (F08). Otherwise set `cancelledAt` |
| Result | Success sets `sentAt`. Failure clears the claim for the next run. Send timeout 30 seconds |
| Job | `src/jobs/run.ts`: sends all unsent rows oldest first, then logs counts and `oldestUnsentAgeSeconds`. Exit code is non-zero only if the run itself fails |

## Settings

| Variable | Rule |
|---|---|
| `EMAIL_ALLOWLIST` | Comma-separated addresses or `@domain` entries, case ignored. Empty or unset: no restriction. Applied in the mailer to **all** email, invites and resets included ([infra plan](../../infra-plan.md#environments)) |
