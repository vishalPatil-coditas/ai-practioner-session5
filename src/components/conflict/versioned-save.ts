import type { ApiResult } from "@/components/api-client";

export type Versioned<V> = { value: V; version: number };

export type SaveState<V> =
  | { kind: "idle" | "saving" | "saved" | "resolved" }
  | { kind: "conflict"; theirs: Versioned<V>; mine: V }
  | { kind: "error"; mine: V; message: string; retryable: boolean };

/** `newer` is what a save taught us that the server render may not show yet. */
export type Snapshot<V> = { state: SaveState<V>; newer: Versioned<V> | null };

export const RESOLVED_MESSAGE = "This incident is resolved. Reopen it to make changes.";
/** Shown with text that was typed but not saved. */
export const UNSAVED_RESOLVED_MESSAGE = "This incident was resolved. Reopen it to save.";

/** Also true when the server already holds our value, as after a retry that had applied. */
export function isSaved(result: ApiResult<unknown>, mine: unknown): boolean {
  return result.ok || (result.code === "conflict" && result.current?.value === mine);
}

export function newest<V>(current: Versioned<V>, newer: Versioned<V> | null): Versioned<V> {
  return newer && newer.version > current.version ? newer : current;
}

type Options<V> = {
  /** What the page shows now. */
  current: Versioned<V>;
  send(value: V, version: number): Promise<ApiResult<unknown>>;
  onChange(snapshot: Snapshot<V>): void;
};

/** The conflict rules for one separately versioned item. */
export function createVersionedSave<V>(initial: Options<V>) {
  let options = initial;
  let state: SaveState<V> = { kind: "idle" };
  let newer: Versioned<V> | null = null;
  /** The version the next save carries. Unset means the one on screen. */
  let base: number | undefined;
  let attempt: { value: V; version: number } | undefined;

  function set(next: SaveState<V>): void {
    state = next;
    options.onChange({ state, newer });
  }

  function refused(result: ApiResult<unknown> & { ok: false }, value: V, version: number): void {
    if (result.code === "conflict" && result.current) {
      newer = result.current as Versioned<V>;
      base = newer.version;
      set({ kind: "conflict", theirs: newer, mine: value });
    } else if (result.code === "incident_resolved") {
      base = undefined;
      set({ kind: "resolved" });
    } else {
      base = version;
      set({
        kind: "error",
        mine: value,
        message: Object.values(result.fields ?? {})[0] ?? result.message,
        retryable: result.status === 0 || result.status >= 500,
      });
    }
  }

  async function submit(value: V, version: number): Promise<void> {
    attempt = { value, version };
    set({ kind: "saving" });
    const result = await options.send(value, version);
    if (!result.ok && !isSaved(result, value)) return refused(result, value, version);

    const shown = newest(options.current, newer);
    // The server raises the version by one, unless the value was already this one.
    const unchanged = result.ok && shown.version === version && shown.value === value;
    if (!result.ok) newer = result.current as Versioned<V>;
    else if (!unchanged) newer = { value, version: version + 1 };
    // What the user has seen. A later change on screen counts only once they begin again.
    base = result.ok ? (unchanged ? version : version + 1) : newer!.version;
    set({ kind: "saved" });
  }

  return {
    /** Takes what the latest render shows. */
    update(next: Options<V>): void {
      options = next;
    },
    /** Remembers the version on screen. A pending conflict or failure keeps its own. */
    begin(version?: number): void {
      if (state.kind === "saving" || state.kind === "conflict" || state.kind === "error") return;
      base = version ?? newest(options.current, newer).version;
    },
    /** After a conflict this carries the newer version, which the user has now seen. */
    async save(value: V): Promise<void> {
      if (state.kind === "saving") return;
      await submit(value, base ?? newest(options.current, newer).version);
    },
    async useMine(): Promise<void> {
      if (state.kind === "conflict") await submit(state.mine, state.theirs.version);
    },
    /** Drops the user's side of a conflict or failure. Nothing is sent. */
    keepTheirs(): void {
      if (state.kind === "saving") return;
      base = undefined;
      if (state.kind !== "idle") set({ kind: "idle" });
    },
    async retry(): Promise<void> {
      if (state.kind === "error" && attempt) await submit(attempt.value, attempt.version);
    },
  };
}
