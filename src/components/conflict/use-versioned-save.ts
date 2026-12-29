import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ApiResult } from "@/components/api-client";
import { createVersionedSave, newest, type Snapshot, type Versioned } from "./versioned-save";

export type { Versioned };

type Options<V> = {
  /** From the server render. */
  current: Versioned<V>;
  send(value: V, version: number): Promise<ApiResult<unknown>>;
  /** The incident's, from controls that are only offered while it is open. */
  revision?: number;
};

/**
 * Saves one versioned item without ever overwriting a newer value unasked. `latest` is the
 * value to show: the server render, or what a save has since learned.
 */
export function useVersionedSave<V>({ current, send, revision }: Options<V>) {
  const router = useRouter();
  const [{ state, newer }, setSnapshot] = useState<Snapshot<V>>({
    state: { kind: "idle" },
    newer: null,
  });

  function onChange(snapshot: Snapshot<V>): void {
    setSnapshot(snapshot);
    const { kind } = snapshot.state;
    if (kind === "saved" || kind === "conflict" || kind === "resolved") router.refresh();
  }

  // The revision on screen when the last save was sent.
  const sentAt = useRef(revision);
  function sendAt(value: V, version: number) {
    sentAt.current = revision;
    return send(value, version);
  }

  const [controller] = useState(() => createVersionedSave<V>({ current, send, onChange }));
  const { update, ...actions } = controller;
  useLayoutEffect(() => update({ current, send: sendAt, onChange }));

  // Still offered by a newer render after being refused as resolved: it has been reopened.
  const { keepTheirs } = controller;
  useEffect(() => {
    if (state.kind === "resolved" && revision! > sentAt.current!) keepTheirs();
  }, [state.kind, revision, keepTheirs]);

  return { ...actions, state, latest: newest(current, newer) };
}
