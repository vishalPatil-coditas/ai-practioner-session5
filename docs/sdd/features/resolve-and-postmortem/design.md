# F07 Resolve and postmortem: design

Global design: [../../design.md](../../design.md) (S05, S06). Behaviour: [spec.md](spec.md).

## Screens and states

| Screen | Addition | States |
|---|---|---|
| S05 header | **Resolve** (open) or **Reopen** (resolved), members only, each with a confirm dialog | busy; refused because someone else did it first: refresh and say so |
| S05 resolved | All edit controls and composers removed; link **View the postmortem** | Empty lists read "None recorded" |
| S05 reopened | Edit controls return; the link **View the postmortem** stays, because the postmortem can still be edited | |
| S05 open draft when resolved elsewhere | The editor stays with its text and says "This incident was resolved. Reopen it to save." Also applies to composers | Draft kept until saved or discarded |
| S06 header | Back to the incident, title, severity, practice badge, status, **Export Markdown** | Skeleton; 404: "No postmortem yet. It is created when the incident is resolved." |
| S06 facts | Declared, resolved, duration, lead, communications owner, impact, understanding; collapsed lists of attempted fixes, actions, status updates, timeline | Note: "Read from the incident record. To correct them, reopen the incident." |
| S06 sections | Four Editable fields (F03) with the free-text component (F04) | view, editing, saving, conflict, error, read-only (viewer); empty: "Not written yet." |

Differences from the global design:
- S06 also polls and shows the freshness indicator and "Not updating" banner (the global design lists S03, S05, S08), for NFR-01.
- Lists on S06 and in the export are oldest first, so the record reads as a story.

## Data

| Model | Fields | Constraints |
|---|---|---|
| `Postmortem` | id, incidentId, createdAt | `incidentId` unique; restrict on delete |
| `PostmortemSection` | id, postmortemId, key, body (text, default ""), version (default 1), updatedById?, updatedAt | unique (`postmortemId`, `key`); restrict on delete |

`key`: `summary`, `root_cause`, `went_well`, `to_improve`. Follow-ups are added by F08. No facts are copied ([ADR-09](../../architecture-decisions.md)).

## API

All need a session. Writes need the member role and a matching `Origin` (F01).

| Route | Body | Success | Errors |
|---|---|---|---|
| `POST /api/incidents/:id/resolve` | none | 200 incident | 401, 403, 404, 409 `incident_resolved` |
| `POST /api/incidents/:id/reopen` | none | 200 incident | 401, 403, 404, 409 `incident_open` |
| `GET /api/incidents/:id/postmortem` | | 200, below | 401, 404 |
| `PATCH /api/incidents/:id/postmortem/sections` | one of `summary`, `rootCause`, `wentWell`, `toImprove`, plus `version` | 200 `{body, version, updatedAt, updatedBy}` | 401, 403, 404, 409 `conflict`, 422 |
| `GET /api/incidents/:id/postmortem/export` | | 200 `text/markdown; charset=utf-8`, attachment | 401, 404 |

`GET .../postmortem` returns `{incident, attempts, actions, statusUpdates, timeline, sections}`. `incident` includes `durationSeconds` (null while open) and `revision`.

`incident_open` is a new error code alongside those in the shared conventions.

## Writes

| Write | In one transaction, through the F02 wrapper |
|---|---|
| Resolve | Lock incident; require open; set `status`, `resolvedAt`; create the postmortem and four sections if missing; timeline `incident_resolved`; raise `revision` |
| Reopen | Lock incident; require resolved; set `status` open, clear `resolvedAt`; set `majorSince` to now if SEV1 or SEV2; timeline `incident_reopened`; raise `revision` |
| Section save | Check version; update body and version; raise `revision`; no timeline entry |

The open check for other writes happens in the wrapper **after** the incident row is locked, so a write cannot commit after a resolve.

| Write on a resolved incident | Allowed |
|---|---|
| Reopen, postmortem sections, follow-ups (F08) | Yes |
| Every other incident write | No |

## Validation

- Section body: string, 0 to 20,000 characters. Line breaks kept.
- Exactly one section field per PATCH; `version` is a positive integer.

## Export file

- Name: `postmortem-<declared date>-<title slug>.md`; slug is ASCII letters, digits and hyphens, at most 60 characters, or `incident`.
- Order: title (prefixed `[PRACTICE]` for practice), facts table, Summary, Impact, Current understanding, Root cause, What went well, What to improve, Attempted fixes, Actions, Status updates, Timeline. F08 adds Follow-ups.
- Times use `TEAM_TIME_ZONE` and name it (the file is built on the server, so viewer-local time is not available).
- User text is escaped for Markdown and HTML. Links are written only for `http` and `https`.
- Empty section: "Not written yet." Empty list: "None recorded".
