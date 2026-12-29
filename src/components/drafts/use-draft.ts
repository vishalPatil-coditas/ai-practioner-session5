import { useCallback, useMemo, useSyncExternalStore } from "react";

export type Draft = { text: string; baseVersion?: number };

const PREFIX = "draft:";
/** Outside the prefix, so it is not itself a draft. */
const OWNER_KEY = "draft-owner";
const listeners = new Set<() => void>();
// Only what sessionStorage would not take (full or blocked), so typing still shows.
const unstored = new Map<string, string>();
let warnOnUnload = true;

export function draftKey(userId: string, scopeId: string, field: string): string {
  return `${PREFIX}${userId}:${scopeId}:${field}`;
}

function readRaw(key: string): string | null {
  try {
    return unstored.get(key) ?? window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, raw: string | null): void {
  unstored.delete(key);
  try {
    if (raw === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, raw);
  } catch {
    if (raw !== null) unstored.set(key, raw);
  }
  listeners.forEach((listener) => listener());
}

function draftKeys(): string[] {
  let stored: string[] = [];
  try {
    stored = Object.keys(window.sessionStorage);
  } catch {
    // Storage is blocked, so there is nothing in it.
  }
  return [...stored, ...unstored.keys()].filter((key) => key.startsWith(PREFIX));
}

/** The draft as stored now, for code that runs after its component may have gone. */
export function readDraft(key: string): Draft | null {
  const raw = readRaw(key);
  return raw === null ? null : (JSON.parse(raw) as Draft);
}

/** An empty text with no version is an emptied composer, so there is nothing to keep. */
function saveDraft(key: string, text: string, baseVersion?: number): void {
  warnOnUnload = true;
  const empty = text === "" && baseVersion === undefined;
  write(key, empty ? null : JSON.stringify({ text, baseVersion }));
}

export function clearAllDrafts(): void {
  draftKeys().forEach((key) => write(key, null));
}

/**
 * Who signed in to this tab. Drafts another person left behind are kept for them, but raise no
 * warning for someone who cannot see them.
 */
export function setDraftOwner(userId: string): void {
  write(OWNER_KEY, userId);
}

/** For leaving to sign in again: the drafts are stored and will be there on return. */
export function disableUnloadWarning(): void {
  warnOnUnload = false;
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (event) => {
    const owner = readRaw(OWNER_KEY);
    const own = owner === null ? PREFIX : `${PREFIX}${owner}:`;
    if (warnOnUnload && draftKeys().some((key) => key.startsWith(own))) event.preventDefault();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Unsaved text kept in this browser tab. Null on the server and until the page is live. */
export function useDraft(key: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null,
  );
  const draft = useMemo(() => (raw === null ? null : (JSON.parse(raw) as Draft)), [raw]);
  const setDraft = useCallback(
    (text: string, baseVersion?: number) => saveDraft(key, text, baseVersion),
    [key],
  );
  const clear = useCallback(() => write(key, null), [key]);
  return { draft, setDraft, clear };
}
