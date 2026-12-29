import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import { declareIncident } from "@/server/incidents/service";
import * as timeline from "@/server/incidents/timeline";
import { writeIncident } from "@/server/incidents/write";
import { resetDb } from "../helpers/db";
import { incidentData, patch } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let other: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  other = await createTestUser();
  id = (await createTestIncident(member.user)).id;
});

async function waitingOnLocks(): Promise<number> {
  const [row] = await getDb().$queryRaw<{ count: number }[]>`
    SELECT count(*)::int AS count FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`;
  return row!.count;
}

/**
 * Holds the incident row until both requests wait for it, so they truly overlap: without the
 * lock in `writeIncident` both would read the same version before either wrote.
 */
async function overlapping<T>(requests: () => Promise<T>[]): Promise<T[]> {
  let running: Promise<T>[] = [];
  await getDb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Incident" WHERE id = ${id} FOR UPDATE`;
    running = requests();
    await vi.waitFor(async () => expect(await waitingOnLocks()).toBe(2), { timeout: 3000 });
  });
  return Promise.all(running);
}

describe("declareIncident", () => {
  it("F02-TC13 leaves no incident behind when its timeline entry cannot be written", async () => {
    const before = await incidentData();
    vi.spyOn(timeline, "addTimelineEntry").mockRejectedValueOnce(new Error("boom"));
    await expect(
      declareIncident(member.user, { title: "Checkout down", severity: "SEV1" }),
    ).rejects.toThrow("boom");
    expect(await incidentData()).toEqual(before);
  });
});

describe("writeIncident", () => {
  it("F02-TC13 changes nothing when the change fails part way", async () => {
    const before = await incidentData();
    await expect(
      writeIncident({ actor: member.user, incidentId: id }, async ({ tx, addEntry }) => {
        await tx.incident.update({ where: { id }, data: { severity: "SEV1" } });
        await addEntry("severity_changed", { from: "SEV3", to: "SEV1" });
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await incidentData()).toEqual(before);
  });

  it("raises the revision once, unless the change says there was none", async () => {
    const revision = async () =>
      (await getDb().incident.findUniqueOrThrow({ where: { id } })).revision;

    await writeIncident({ actor: member.user, incidentId: id }, async () => {});
    expect(await revision()).toBe(2);
    await writeIncident({ actor: member.user, incidentId: id }, async ({ noChange }) => noChange());
    expect(await revision()).toBe(2);
  });

  it("F02-TC23 lets one of two concurrent saves of the same version through", async () => {
    const results = await overlapping(() => [
      patch(member.cookie, id, { severity: "SEV1", version: 1 }),
      patch(other.cookie, id, { severity: "SEV2", version: 1 }),
    ]);

    const saved = results.find((result) => result.status === 200)!;
    const refused = results.find((result) => result.status === 409)!;
    expect(refused.body.error).toMatchObject({
      code: "conflict",
      current: { value: saved.body.incident.severity, version: 2 },
    });
    const { incidents, entries } = await incidentData();
    expect(incidents[0]).toMatchObject({ severityVersion: 2, revision: 2 });
    expect(entries.filter((entry) => entry.type === "severity_changed")).toHaveLength(1);
  });

  it("F02-TC24 saves two different fields changed at the same time", async () => {
    const results = await overlapping(() => [
      patch(member.cookie, id, { severity: "SEV1", version: 1 }),
      patch(other.cookie, id, { leadId: other.user.id, version: 1 }),
    ]);

    expect(results.map((result) => result.status)).toEqual([200, 200]);
    const { incidents } = await incidentData();
    expect(incidents[0]).toMatchObject({ severity: "SEV1", leadId: other.user.id, revision: 3 });
  });
});
