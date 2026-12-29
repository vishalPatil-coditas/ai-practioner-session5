import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { patch } from "../helpers/incident-api";
import { queuedOnIncident } from "../helpers/incident-lock";
import { createTestIncident } from "../helpers/incidents";
import { reopen, resolve } from "../helpers/resolve-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;
type Send = () => Promise<{ status: number; body: unknown }>;
/** Runs while the incident is open, so it can first create what its request changes. */
type Write = (member: TestUser, id: string) => Send | Promise<Send>;

/**
 * Every route that changes an open incident: a new one adds a line here. Each request must be
 * one that succeeds while the incident is open.
 */
const writes: [string, Write][] = [
  ["severity", (by, id) => () => patch(by.cookie, id, { severity: "SEV1", version: 1 })],
  ["lead", (by, id) => () => patch(by.cookie, id, { leadId: other.user.id, version: 1 })],
  ["comms owner", (by, id) => () => patch(by.cookie, id, { commsOwnerId: by.user.id, version: 1 })],
];

let member: TestUser;
let other: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  other = await createTestUser();
  id = (await createTestIncident(member.user)).id;
});

/** Every row of every table, so that a later feature's rows are compared too. */
async function allRows() {
  const db = getDb();
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename`;
  const rows: Record<string, unknown> = {};
  for (const { name } of tables) {
    rows[name] = await db.$queryRawUnsafe(`SELECT t::text AS row FROM ${name} t ORDER BY 1`);
  }
  return rows;
}

const refused = { status: 409, body: { error: { code: "incident_resolved" } } };

describe("writes on a resolved incident", () => {
  it.each(writes)("F07-TC09 refuses a %s write and changes nothing", async (_name, write) => {
    const send = await write(member, id);
    await resolve(member.cookie, id);
    const before = await allRows();

    expect(await send()).toMatchObject(refused);
    expect(await allRows()).toEqual(before);

    // The same request goes through once reopened, so only the resolve stood in its way.
    await reopen(member.cookie, id);
    expect((await send()).status).toBeLessThan(300);
  });

  it.each(writes)("F07-TC10 refuses a %s write that waited on a resolve", async (_name, write) => {
    const send = await write(member, id);
    const row = () => getDb().incident.findUniqueOrThrow({ where: { id } });
    const entries = () => getDb().timelineEntry.count({ where: { incidentId: id } });
    const before = { row: await row(), entries: await entries() };

    const [resolved, late] = await queuedOnIncident(id, [() => resolve(member.cookie, id), send]);

    expect(resolved!.status).toBe(200);
    expect(late).toMatchObject(refused);
    // Only the resolve raised the revision and added to the timeline.
    const after = await row();
    expect(after).toEqual({
      ...before.row,
      status: "resolved",
      resolvedAt: after.resolvedAt,
      revision: before.row.revision + 1,
    });
    expect(after.resolvedAt).not.toBeNull();
    expect(await entries()).toBe(before.entries + 1);
  });
});
