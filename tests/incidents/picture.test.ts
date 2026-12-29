import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import { getIncident } from "@/server/incidents/queries";
import { updateSchema } from "@/server/incidents/schemas";
import { resetDb } from "../helpers/db";
import { incidentData, patch, read } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let other: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  other = await createTestUser({ role: "admin" });
  id = (await createTestIncident(member.user)).id;
});

const ref = ({ user }: TestUser) => ({ id: user.id, name: user.name });

async function waitingOnLocks(): Promise<number> {
  const [row] = await getDb().$queryRaw<{ count: number }[]>`
    SELECT count(*)::int AS count FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`;
  return row!.count;
}

describe("impact and current understanding", () => {
  it("F04-TC01 saves impact and records what changed", async () => {
    const before = Date.now();
    const { status, body } = await patch(member.cookie, id, {
      impact: "Nobody can pay",
      version: 1,
    });
    expect(status).toBe(200);
    expect(body.incident).toMatchObject({
      impact: "Nobody can pay",
      impactVersion: 2,
      understanding: "",
      understandingVersion: 1,
      revision: 2,
    });

    const { timeline } = (await getIncident(id))!;
    expect(timeline[0]).toMatchObject({
      type: "impact_changed",
      details: { old: "", new: "Nobody can pay" },
      author: ref(member),
    });
    expect(Date.parse(timeline[0]!.createdAt)).toBeGreaterThanOrEqual(before);

    const seen = await read(other.cookie, id);
    expect(seen.body.incident).toMatchObject({ impact: "Nobody can pay", impactVersion: 2 });
  });

  it("F04-TC02 saves current understanding and leaves the impact version", async () => {
    await patch(member.cookie, id, { understanding: "Bad deploy", version: 1 });
    const { status, body } = await patch(other.cookie, id, {
      understanding: "Expired certificate",
      version: 2,
    });
    expect(status).toBe(200);
    expect(body.incident).toMatchObject({
      understanding: "Expired certificate",
      understandingVersion: 3,
      impact: "",
      impactVersion: 1,
      revision: 3,
    });

    const { timeline } = (await getIncident(id))!;
    expect(timeline[0]).toMatchObject({
      type: "understanding_changed",
      details: { old: "Bad deploy", new: "Expired certificate" },
      author: ref(other),
    });
  });

  it("F04-TC03 lets one of two concurrent saves of the same version through", async () => {
    // Holding the row until both wait makes them overlap, so the lock is what is being tested.
    let running: ReturnType<typeof patch>[] = [];
    await getDb().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "Incident" WHERE id = ${id} FOR UPDATE`;
      running = [
        patch(member.cookie, id, { impact: "Payments fail", version: 1 }),
        patch(other.cookie, id, { impact: "Sign-in fails", version: 1 }),
      ];
      await vi.waitFor(async () => expect(await waitingOnLocks()).toBe(2), { timeout: 3000 });
    });
    const results = await Promise.all(running);

    const saved = results.find((result) => result.status === 200)!;
    const refused = results.find((result) => result.status === 409)!;
    expect(refused.body.error).toMatchObject({
      code: "conflict",
      current: { value: saved.body.incident.impact, version: 2 },
    });
    const { incidents, entries } = await incidentData();
    expect(incidents[0]).toMatchObject({ impactVersion: 2, revision: 2 });
    expect(entries.filter((entry) => entry.type === "impact_changed")).toHaveLength(1);
  });

  it("F04-TC04 does not conflict between impact and understanding", async () => {
    const first = await patch(member.cookie, id, { impact: "Payments fail", version: 1 });
    const second = await patch(other.cookie, id, { understanding: "Bad deploy", version: 1 });
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(second.body.incident).toMatchObject({
      impact: "Payments fail",
      understanding: "Bad deploy",
    });
  });

  it("F04-TC05 takes 0 to 5000 characters and trims them", () => {
    for (const field of ["impact", "understanding"]) {
      const parse = (text: string) => updateSchema.safeParse({ [field]: text, version: 1 });
      for (const text of ["", "a".repeat(5000)]) {
        expect(parse(text).data).toEqual({ [field]: text, version: 1 });
      }
      expect(parse("a".repeat(5001)).success).toBe(false);
      expect(parse("  padded \n").data).toEqual({ [field]: "padded", version: 1 });
      expect(parse(` ${"a".repeat(5000)} `).success).toBe(true);
    }
  });

  it("puts a too long text on its field and stores nothing", async () => {
    const before = await incidentData();
    for (const field of ["impact", "understanding"]) {
      const { status, body } = await patch(member.cookie, id, {
        [field]: "a".repeat(5001),
        version: 1,
      });
      expect(status).toBe(422);
      expect(body.error.fields).toEqual({ [field]: "Use at most 5000 characters." });
    }
    expect(await incidentData()).toEqual(before);
  });

  it("allows saving either text empty again", async () => {
    await patch(member.cookie, id, { impact: "Payments fail", version: 1 });
    const { status, body } = await patch(member.cookie, id, { impact: "  ", version: 2 });
    expect(status).toBe(200);
    expect(body.incident).toMatchObject({ impact: "", impactVersion: 3 });
  });

  it("F04-TC06 saves nothing when the stored text is sent", async () => {
    await patch(member.cookie, id, { impact: "Payments fail", version: 1 });
    const before = await incidentData();

    for (const change of [
      { impact: " Payments fail ", version: 2 },
      { understanding: "", version: 1 },
    ]) {
      expect((await patch(member.cookie, id, change)).status).toBe(200);
    }
    expect(await incidentData()).toEqual(before);
  });
});
