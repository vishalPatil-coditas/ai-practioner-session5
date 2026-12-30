import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { assignCommsOwner } from "@/server/incidents/service";
import { resetDb } from "../helpers/db";
import { patch } from "../helpers/incident-api";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
import { overdueUpdates, postUpdate } from "../helpers/status-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

const MINUTE = 60_000;

let lead: TestUser;
let owner: TestUser;
let id: string;
let majorSince: Date;
let dueSince: string;

/** Becoming major cannot be back-dated through the app. */
async function backDate(incidentId: string, minutes: number): Promise<Date> {
  const since = new Date(Date.now() - minutes * MINUTE);
  await getDb().incident.update({ where: { id: incidentId }, data: { majorSince: since } });
  return since;
}

async function overdueIncident() {
  const incident = await createTestIncident(lead.user, { title: "Down", severity: "SEV1" });
  await assignCommsOwner(lead.user, incident.id, { commsOwnerId: owner.user.id, version: 1 });
  return incident.id;
}

const items = async ({ cookie }: TestUser) => {
  const { status, body } = await overdueUpdates(cookie);
  expect(status).toBe(200);
  return body.items;
};

beforeEach(async () => {
  await resetDb();
  lead = await createTestUser();
  owner = await createTestUser({ role: "admin" });
  id = await overdueIncident();
  majorSince = await backDate(id, 31);
  dueSince = new Date(majorSince.getTime() + 30 * MINUTE).toISOString();
});

describe("overdue updates", () => {
  it("F05-TC14 are given only to a lead or communications owner who can post", async () => {
    const item = { incidentId: id, title: "Down", severity: "SEV1", isPractice: false, dueSince };
    expect(await items(lead)).toEqual([item]);
    expect(await items(owner)).toEqual([item]);
    expect(await items(await createTestUser())).toEqual([]);

    // Both roles, on a SEV2 practice incident declared after the SEV1 one.
    const both = await createTestUser();
    const mine = await createTestIncident(both.user, { severity: "SEV2", isPractice: true });
    await assignCommsOwner(both.user, mine.id, { commsOwnerId: both.user.id, version: 1 });
    await backDate(mine.id, 40);
    expect(await items(both)).toMatchObject([
      { incidentId: mine.id, severity: "SEV2", isPractice: true },
    ]);

    // Several are listed SEV1 first.
    await getDb().incident.update({ where: { id }, data: { commsOwnerId: both.user.id } });
    expect((await items(both)).map((entry: { severity: string }) => entry.severity)).toEqual([
      "SEV1",
      "SEV2",
    ]);

    // Still named as lead, but now a viewer.
    await getDb().user.update({ where: { id: lead.user.id }, data: { role: "viewer" } });
    expect(await items(lead)).toEqual([]);

    const signedOut = await overdueUpdates();
    expect(signedOut.status).toBe(401);
    expect(Object.keys(signedOut.body)).toEqual(["error"]);
  });

  it("F05-TC15 keep their due time between SEV1 and SEV2 and follow the lead", async () => {
    const next = await createTestUser();

    expect((await patch(lead.cookie, id, { severity: "SEV2", version: 1 })).status).toBe(200);
    expect(await items(lead)).toMatchObject([{ severity: "SEV2", dueSince }]);

    expect((await patch(lead.cookie, id, { leadId: next.user.id, version: 1 })).status).toBe(200);
    expect(await items(next)).toMatchObject([{ incidentId: id, dueSince }]);
    expect(await items(lead)).toEqual([]);
  });

  it("F05-TC16 clear on an update, on SEV3 and on resolving", async () => {
    const lowered = await overdueIncident();
    const resolved = await overdueIncident();
    await backDate(lowered, 31);
    await backDate(resolved, 31);
    expect(await items(lead)).toHaveLength(3);

    expect((await postUpdate(lead.cookie, id, { body: "Still on it" })).status).toBe(201);
    expect((await patch(lead.cookie, lowered, { severity: "SEV3", version: 1 })).status).toBe(200);
    await resolveTestIncident(resolved);

    expect(await items(lead)).toEqual([]);
    expect(await items(owner)).toEqual([]);
  });

  it("F05-TC16 come back 30 minutes after the newest update", async () => {
    await backDate(id, 120);
    const older = new Date(Date.now() - 90 * MINUTE);
    const newest = new Date(Date.now() - 31 * MINUTE);
    await getDb().statusUpdate.createMany({
      data: [older, newest].map((createdAt) => ({
        incidentId: id,
        authorId: lead.user.id,
        body: "Update",
        createdAt,
      })),
    });

    expect(await items(lead)).toMatchObject([
      { dueSince: new Date(newest.getTime() + 30 * MINUTE).toISOString() },
    ]);
  });
});
