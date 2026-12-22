# F03 Live collaboration: plan

The polling half of T-05. Builds on [F02's interfaces](../declare-and-organise/plan.md#shared-interfaces-later-features-use-these) (server components, versions) and F01's `apiFetch`.

## Approach

- The page renders with a token. The poller compares it with the endpoint's and calls `router.refresh()` when they differ, which keeps client state. The baseline is the rendered token, so a failed refresh is retried.
- Drafts live in `sessionStorage`, keyed by user, incident and field, with the version they started from.
- On a 401, `apiFetch` switches off the unload warning and goes to `/sign-in?next=…`; drafts are already stored.
- Conflict logic is plain TypeScript with no React, so it is unit tested directly.

## Shared interfaces (later features use these)

```tsx
// src/components/live/live-provider.tsx : one per page that must stay fresh
<LiveProvider url={`/api/incidents/${id}/revision`} token={String(incident.revision)}>…</LiveProvider>
useLive(): { stale: boolean; lastUpdatedAt: Date; checkNow(): void };
<FreshnessIndicator />                         // src/components/live/freshness-indicator.tsx

// src/components/conflict/use-versioned-save.ts
type Versioned<V> = { value: V; version: number };
useVersionedSave<V>(options: {
  current: Versioned<V>;                       // from the server render
  send(value: V, version: number): Promise<ApiResult<unknown>>;
}): {
  state: { kind: "idle" | "saving" | "saved" | "resolved" }
       | { kind: "conflict"; theirs: Versioned<V>; mine: V }
       | { kind: "error"; mine: V; message: string };
  begin(): void;                               // remember the version on screen
  save(value: V): Promise<void>;
  useMine(): Promise<void>;
  keepTheirs(): void;
  retry(): Promise<void>;
};

// src/components/conflict/
<VersionedSelect label options current send />          // drop-downs: severity, roles, action status, fix outcome
<ConflictChoice theirs mine onUseMine onKeepTheirs />   // labels as strings; for dialogs
<EditableField label draftKey current canEdit send />   // text: impact, understanding, postmortem sections

// src/components/drafts/use-draft.ts : every free-text input, including composers
draftKey(userId: string, scopeId: string, field: string): string;
useDraft(key: string): { draft: { text: string; baseVersion?: number } | null;
                         setDraft(text: string, baseVersion?: number): void; clear(): void };
clearAllDrafts(): void;

// src/server/auth/next-path.ts
safeNextPath(next: string | null, fallback: string): string;
```

## Files

| Path | Change |
|---|---|
| `src/server/incidents/revision.ts` | `getIncidentToken(id)`, `getListToken()` |
| `src/app/api/incidents/[id]/revision/route.ts`, `src/app/api/incidents/revision/route.ts` | New; the static `revision` segment wins over `[id]` |
| `src/components/live/` | `poller.ts` (`createPoller`), provider, indicator, banner |
| `src/components/conflict/`, `src/components/drafts/` | As above |
| `src/components/api-client.ts` | 401 redirect, request time-out |
| `src/components/incident/{roles,severity-dialog}.tsx` | Use the conflict components |
| `src/app/(app)/incidents/`, `[id]/`, `new/` | `LiveProvider`, title draft |
| Sign-in page, sign-out action, `src/server/auth/next-path.ts` | `next` and `clearAllDrafts` |
| `vitest.config.ts`, `package.json` | `jsdom` and `@testing-library/react` for component tests (per-file environment) |

`EditableField` renders a plain `textarea`; F04 replaces it with its free-text component.

## Order

Revision routes, poller and banner, drafts, conflict state, components, wiring into F02 screens, sign-in return, E2E.

## Risks

| Risk | Response |
|---|---|
| Hidden tabs throttle timers | Check at once on becoming visible |
| Next.js reloads the page if a refresh fetch fails | Refresh only after a successful check; drafts survive a reload |
| Open tabs keep sessions alive | Accepted |
| Retried creates (notes, updates) can duplicate after a lost response | Not solved here; F04 and F05 keep the draft and the user checks the list |
| Polling load | About 3 requests a second at 30 users; one indexed read; T-12 measures it |
