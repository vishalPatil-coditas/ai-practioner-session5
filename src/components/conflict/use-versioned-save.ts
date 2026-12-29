import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import type { ApiResult } from "@/components/api-client";
import { createVersionedSave, newest, type Snapshot, type Versioned } from "./versioned-save";

export type { Versioned };

type Options<V> = {
  /** From the server render. */
  current: Versioned<V>;
  send(value: V, version: number): Promise<ApiResult<unknown>>;
};

/**
 * Saves one versioned item without ever overwriting a newer value unasked. `latest` is the
 * value to show: the server render, or what a save has since learned.
 */
export function useVersionedSave<V>({ current, send }: Options<V>) {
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

  const [controller] = useState(() => createVersionedSave<V>({ current, send, onChange }));
  const { update, ...actions } = controller;
  useLayoutEffect(() => update({ current, send, onChange }));

  return { ...actions, state, latest: newest(current, newer) };
}
