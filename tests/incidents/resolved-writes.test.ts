import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { patch } from "../helpers/incident-api";
import { queuedOnIncident } from "../helpers/incident-lock";
import { createTestIncident } from "../helpers/incidents";
import { addAction, addAttempt, addNote, patchAction, patchAttempt } from "../helpers/picture-api";
import { reopen, resolve } from "../helpers/resolve-api";
import { postUpdate } from "../helpers/status-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;
type Send = () => Promise<{ status: number; body: unknown }>;
/** Runs while the incident is open, so it can first create what its request changes. */
type Write = (member: TestUser, id: string) => Send | Promise<Send>;

const attempt = { description: "Restarted the pods", outcome: "unknown" };
const action = (by: TestUser) => ({ description: "Watch the error rate", ownerId: by.user.id });

/**
 * Every route that changes an open incident: a new one adds a line here. Each request must be
 * one that succeeds while the incident is open.
 */
const writes: [string, Write][] = [
  ["severity", (by, id) => () => patch(by.cookie, id, { severity: "SEV1", version: 1 })],
  ["lead", (by, id) => () => patch(by.cookie, id, { leadId: other.user.id, version: 1 })],
  ["comms owner", (by, id) => () => patch(by.cookie, id, { commsOwnerId: by.user.id, version: 1 })],
  ["impact", (by, id) => () => patch(by.cookie, id, { impact: "Payments fail", version: 1 })],
  ["understanding", (by, id) => () => patch(by.cookie, id, { understanding: "DNS", version: 1 })],
  ["attempt add", (by, id) => () => addAttempt(by.cookie, id, attempt)],
  [
    "attempt change",
    async (by, id) => {
      const attemptId = (await addAttempt(by.cookie, id, attempt)).body.attempt.id;
      return () => patchAttempt(by.cookie, id, attemptId, { outcome: "worked", version: 1 });
    },
  ],
  ["action add", (by, id) => () => addAction(by.cookie, id, action(by))],
  [
    "action change",
    async (by, id) => {
      const actionId = (await addAction(by.cookie, id, action(by))).body.action.id;
      return () => patchAction(by.cookie, id, actionId, { status: "done", version: 1 });
    },
  ],
  ["note", (by, id) => () => addNote(by.cookie, id, { text: "Errors are falling" })],
  ["status update", (by, id) => () => postUpdate(by.cookie, id, { body: "Looking into it" })],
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

/** The rows a late write could change that the resolve itself leaves alone. */
async function rowsResolveLeaves() {
  const rows = await allRows();
  for (const table of ["Incident", "TimelineEntry", "Postmortem", "PostmortemSection"]) {
    delete rows[`"${table}"`];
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
    const untouched = await rowsResolveLeaves();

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
    expect(await rowsResolveLeaves()).toEqual(untouched);
  });
});
