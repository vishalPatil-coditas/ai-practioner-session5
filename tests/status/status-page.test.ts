import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { getStatusPage } from "@/server/status/status-page";
import { resetDb } from "../helpers/db";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
import { postUpdate, statusPage } from "../helpers/status-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

const HOUR = 60 * 60 * 1000;

let member: TestUser;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
});

const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe("status page", () => {
  it("F05-TC06 gives open incidents SEV1 first, each with only its latest update", async () => {
    // Declared first, so that severity and not age puts it on top.
    const real = await createTestIncident(member.user, { title: "Down", severity: "SEV1" });
    const older = await createTestIncident(member.user, { severity: "SEV3" });
    const practice = await createTestIncident(member.user, { severity: "SEV3", isPractice: true });
    await postUpdate(member.cookie, real.id, { body: "First" });
    const latest = await postUpdate(member.cookie, real.id, { body: "Second" });

    const { status, body } = await statusPage(member.cookie);
    expect(status).toBe(200);
    expect(ids(body.open)).toEqual([real.id, practice.id, older.id]);
    expect(body.open[0]).toEqual({
      id: real.id,
      title: "Down",
      severity: "SEV1",
      status: "open",
      isPractice: false,
      resolvedAt: null,
      latestUpdate: { body: "Second", createdAt: latest.body.update.createdAt },
    });
    expect(body.open[1]).toMatchObject({ isPractice: true, latestUpdate: null });
    expect(body.resolved).toEqual([]);
  });

  it("F05-TC07 lists incidents resolved in the last 168 hours, newest resolved first", async () => {
    // Declared in the reverse of resolution order, so that only resolvedAt can put `recent` first.
    const [recent, within, older] = [
      await createTestIncident(member.user),
      await createTestIncident(member.user),
      await createTestIncident(member.user),
    ];
    await postUpdate(member.cookie, within.id, { body: "Fixed" });
    const resolvedAt = new Date(Date.now() - 168 * HOUR + 60_000);
    await resolveTestIncident(within.id, resolvedAt);
    await resolveTestIncident(recent.id, new Date(Date.now() - HOUR));
    await resolveTestIncident(older.id, new Date(Date.now() - 168 * HOUR - 60_000));

    const { body } = await statusPage(member.cookie);
    expect(body.open).toEqual([]);
    expect(ids(body.resolved)).toEqual([recent.id, within.id]);
    expect(body.resolved[1]).toMatchObject({
      status: "resolved",
      resolvedAt: resolvedAt.toISOString(),
      latestUpdate: { body: "Fixed" },
    });

    // Exactly 168 hours is still recent.
    const atLimit = await getStatusPage(new Date(resolvedAt.getTime() + 168 * HOUR));
    expect(ids(atLimit.resolved)).toContain(within.id);
    const past = await getStatusPage(new Date(resolvedAt.getTime() + 168 * HOUR + 1));
    expect(ids(past.resolved)).not.toContain(within.id);
  });

  it("F05-TC08 is read by viewers and members, and gives nothing without a session", async () => {
    const viewer = await createTestUser({ role: "viewer" });
    await createTestIncident(member.user);
    const before = await getDb().incident.findMany();

    for (const { cookie } of [viewer, member]) {
      const { status, body } = await statusPage(cookie);
      expect(status).toBe(200);
      expect(body.open).toHaveLength(1);
    }

    const { status, body } = await statusPage();
    expect(status).toBe(401);
    expect(Object.keys(body)).toEqual(["error"]);
    expect(JSON.stringify(body)).not.toContain("Checkout");
    expect(await getDb().incident.findMany()).toEqual(before);
  });
});
