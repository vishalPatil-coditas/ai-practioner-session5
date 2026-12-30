import { expect, vi } from "vitest";
import { getDb } from "@/server/db";

export async function waitingOnLocks(): Promise<number> {
  const [row] = await getDb().$queryRaw<{ count: number }[]>`
    SELECT count(*)::int AS count FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`;
  return row!.count;
}

/**
 * Holds the incident row and starts the requests one by one, each once the one before is
 * waiting for the row. They then overlap for certain and get the row in the order given.
 */
export async function queuedOnIncident<T>(id: string, requests: (() => Promise<T>)[]) {
  const running: Promise<T>[] = [];
  await getDb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Incident" WHERE id = ${id} FOR UPDATE`;
    for (const request of requests) {
      running.push(request());
      await vi.waitFor(async () => expect(await waitingOnLocks()).toBe(running.length), {
        timeout: 2000,
      });
    }
  });
  return Promise.all(running);
}
