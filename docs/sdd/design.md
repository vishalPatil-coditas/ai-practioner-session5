# Global design: production incident response

Sources: [requirements.md](requirements.md), [plan.md](plan.md). Mock-up: [layout.html](layout.html).

**Direction:** calm, high-contrast operations style with shadcn/ui and Tailwind CSS. Light and dark themes follow the system setting. Everything works on phones. Accessibility: basic good practice, no formal standard.

## Principles

1. **Current picture first.** Impact, understanding and owners are visible without opening anything.
2. **Updating takes seconds.** Edit in place; ask only for what is required.
3. **Never lose or mislead.** Typed text is kept, stale data says so, and colour is never the only signal.

## Screens

| ID | Screen | Route | Purpose | Covers |
|---|---|---|---|---|
| S01 | Sign in | `/sign-in` | Sign in with email and password | REQ-02, NFR-04, NFR-05 |
| S02 | Forgot / set password | `/forgot-password`, `/set-password` | Request a reset; set a password from a reset or invite link (an invitee also enters their name); expired or used link | REQ-01, REQ-03 |
| S03 | Incidents | `/incidents` | Open and resolved incidents, with search and filters | REQ-25, REQ-34, REQ-36 |
| S04 | Declare incident | `/incidents/new` | Title and severity; optional lead and practice flag | REQ-06, REQ-07, REQ-36 |
| S05 | Incident | `/incidents/:id` | The summary view and all work during an incident | REQ-08 to REQ-20, REQ-24 to REQ-26, REQ-36, REQ-37, NFR-01, NFR-03, NFR-06 |
| S06 | Postmortem | `/incidents/:id/postmortem` | Facts, written sections, follow-ups, export | REQ-27 to REQ-30, REQ-35 |
| S07 | Follow-ups | `/follow-ups` | All follow-ups, overdue marks, on-time share; mark done on each open row | REQ-30, REQ-31, REQ-33 |
| S08 | Status | `/status` | Read-only: open and recently resolved incidents with latest update | REQ-21 |
| S09 | Users | `/users` | Invite, pending invites with resend, change role, deactivate (admin only) | REQ-01, REQ-04 |
| S10 | Account | `/account` | Status emails on or off; sign out | REQ-23 |

Viewers see the same screens without edit controls; controls are removed, not disabled (REQ-05).

### Incident screen (S05)

| Order | Block | Notes |
|---|---|---|
| 1 | Header | Severity, title, status, practice badge, declared time and duration, Resolve or Reopen |
| 2 | Roles | Lead and communications owner; an unfilled role is called out (REQ-10). Severity sits here and changes through a dialog |
| 3 | Impact, Current understanding | Edit in place |
| 4 | Actions | Open first; done ones collapsed |
| 5 | Attempted fixes | Outcome: worked, did not work, unknown |
| 6 | Status updates | Composer and list, newest first |
| 7 | Timeline | Note or link composer; newest first |

- Wide screens: blocks 3 to 5 in the main column, 6 and 7 in a side column. Narrow screens: one column in the order above, with a sticky "jump to" bar.
- Blocks 1 to 4 are the 2-minute catch-up view (REQ-17).
- A resolved incident is read-only, links to its postmortem and offers Reopen. Once reopened it keeps the link.
- Jumping to a block leaves its heading clear of the sticky bar.

### Emails

Plain, short, with a link back to the app.

| Email | Subject | Body | Covers |
|---|---|---|---|
| Invite | You are invited to Incident Response | Role and set-password link | REQ-01 |
| Reset | Reset your password | Single-use link and expiry | REQ-03 |
| Status update | `[SEV1] <title>: status update` | Severity, update text, incident link, how to turn emails off | REQ-22, REQ-23 |
| Follow-up reminder | Follow-up due: `<description>` | Due date, incident title, postmortem link | REQ-32 |

## Navigation

- **Top bar:** Incidents, Status, Follow-ups, Users (admin), account menu, and **Declare incident** (members). On phones the links collapse into a menu; Declare stays visible.
- **Landing page:** Incidents for members, Status for viewers.
- **Incident links** always open the incident, open or resolved. The postmortem links back to it (REQ-26).

```mermaid
flowchart LR
  SI[Sign in] --> I[Incidents]
  SI --> ST[Status]
  I -->|Declare| D[Declare] --> INC[Incident]
  I --> INC
  ST --> INC
  INC -->|Resolve| PM[Postmortem]
  PM -->|Back| INC
  PM -->|Add follow-up| F[Follow-ups]
  F --> PM
```

## Tokens

Names follow shadcn/ui CSS variables.

### Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#f7f8fa` | `#0f1218` | Page |
| `card` | `#ffffff` | `#171b23` | Panels |
| `foreground` | `#14181f` | `#e8eaf0` | Text |
| `muted` | `#eef0f3` | `#222833` | Subtle fill |
| `muted-foreground` | `#525b6b` | `#a7b0c0` | Secondary text |
| `border` | `#d5d9e0` | `#303745` | Dividers |
| `input` | `#7d8798` | `#6b7589` | Field borders |
| `primary` / text on it | `#1d4ed8` / `#ffffff` | `#7aa7ff` / `#0b1220` | Main action, links |
| `ring` | `#2563eb` | `#9cc0ff` | Focus |
| `sev1` / text | `#b91c1c` / `#ffffff` | `#f87171` / `#1a0505` | SEV1 |
| `sev2` / text | `#b45309` / `#ffffff` | `#fbbf24` / `#1a1202` | SEV2 |
| `sev3` / text | `#475569` / `#ffffff` | `#94a3b8` / `#0b0f17` | SEV3 |
| `practice` / text | `#6d28d9` / `#ffffff` | `#c4a5ff` / `#150a2e` | Practice |
| `success` | `#15703a` | `#4ade80` | Done, resolved |
| `warning` fill / text | `#fef3c7` / `#78350f` | `#3a2c08` / `#fde68a` | Overdue, secrets hint |
| `destructive` fill / text | `#fee2e2` / `#7f1d1d` | `#3f1515` / `#fecaca` | Errors, deactivate |

### Type, spacing, shape

| Item | Value |
|---|---|
| Font | System UI stack; monospace for nothing but pasted code |
| Sizes | 13 meta, 15 body on desktop, 16 body and inputs on phones, 18 block title, 24 page title |
| Weight | 400 body, 600 titles and labels |
| Spacing | 4, 8, 12, 16, 24, 32 |
| Radius | 8 for panels and controls; full for badges |
| Width | Content up to 1200px |

### Time

- Timestamps in the viewer's local time, 24-hour, with relative age: `14:32 · 8 min ago`.
- Due dates are calendar dates in the team time zone.

## Shared components

| Component | States | Notes |
|---|---|---|
| Button | default, hover, focus, busy, disabled | Primary, secondary, destructive |
| Severity badge | SEV1, SEV2, SEV3 | Always shows the text |
| Status badge | open, resolved | |
| Practice badge | on | Shown wherever the incident appears, including lists, emails and exports (REQ-36) |
| Editable field | view, editing, saving, conflict, error, read-only | Used for impact, understanding, postmortem sections |
| Free-text area | empty, typing, invalid | Always shows "Do not paste passwords, keys or customer data." (NFR-06) |
| Member picker | unfilled, filled | Active members only |
| Action item | to do, in progress, done | Status is a select |
| Attempt item | worked, did not work, unknown | Outcome is a select |
| Timeline entry | automatic, note, link | What, who, when |
| Overdue banner | hidden, shown | See Patterns |
| Freshness indicator | live, not updating | On S03 and S05 to S08; all change together |
| Data list | table, stacked cards | Cards below 640px |
| Confirm dialog | open, busy | |

## Patterns

| Situation | Behaviour |
|---|---|
| Loading | Skeleton in the shape of the content; no full-page spinner |
| Empty | Say what is missing and offer the next step, e.g. "No open incidents" with Declare. Each list on the incident screen has its own message; viewers and resolved incidents get "None recorded" |
| Saved | Value updates in place; short "Saved" message announced politely |
| Invalid (422) | Message under the field; focus moves to the first invalid field |
| Conflict (409), text | Show the newer saved value above the user's text, which stays editable. **Save mine** writes it; **Discard mine** shows the newer value (NFR-03) |
| Conflict (409), drop-down | For severity, roles, action status and fix outcome: show the newer value, say what the user chose, offer **Use mine** or **Keep theirs** (NFR-03) |
| Unsaved text | Drafts stay in the browser tab until saved or discarded and are cleared on sign-out. Cancel asks before discarding changed text; closing the tab warns |
| Signed out (401) | Go to sign in and return afterwards |
| Not allowed (403) | "Your role can read but not change this" |
| Network or server error | Keep the typed text, show Retry |
| Live update | Refresh data in place without moving focus or overwriting an open editor (NFR-01) |
| Polling failing | Banner pinned to the bottom of the window: "Not updating. Last updated 14:32." Every freshness indicator says the same |
| Overdue update | On every screen for the lead and communications owner; it opens the incident with the composer in view and focused (REQ-24) |
| Forms | Visible labels; required fields only marked and validated; one primary button |
| Posting a status update | Button reads **Post and email subscribers**; for practice, **Post (no email: practice)** (REQ-37) |
| Confirm first | Resolve, reopen, change severity, deactivate user, discard changed text. Other changes save directly; incident changes are recorded on the timeline |
| Severity change | **Change severity** opens a dialog; nothing saves until confirmed. It says which levels need 30-minute updates (REQ-11, REQ-24) |
| Expired or used link | Say the link no longer works; offer a new reset link; tell invitees to ask an admin to resend (REQ-01, REQ-03) |
| Sign-in failure | One message for a wrong email or password; a separate "Too many attempts" message when rate limited |

## Responsive and accessibility

| Width | Layout |
|---|---|
| Below 640px | One column; menu button; lists as cards |
| 640px to 959px | One column; lists as tables |
| 960px and up | Incident screen in two columns |

- Semantic HTML: headings, landmarks, labelled fields, real buttons and links.
- Every task works by keyboard; focus is always visible; dialogs hold focus and return it on close.
- Text contrast at least 4.5:1 in both themes.
- Touch targets at least 40px high on phones.
- Saves and incoming changes are announced with a polite live region.

## Open questions

| # | Question | Default until answered |
|---|---|---|
| 1 | What is the product called? | "Incident Response" |
| 2 | Should practice incidents appear on the status page that leadership and support read? | Yes, with the practice badge |
| 3 | Can a deactivated user be reactivated? | Not in the first version |
| 4 | Should resolving warn about open actions or a missing final status update? | No warning |

Requirements open question 5 is answered above (phones: yes; accessibility: basic good practice).
