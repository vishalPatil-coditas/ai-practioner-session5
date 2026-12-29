import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { getIncident } from "@/server/incidents/queries";
import { resetDb } from "../helpers/db";
import { incidentData, list, patch } from "../helpers/incident-api";
import { queuedOnIncident } from "../helpers/incident-lock";
import { createTestIncident } from "../helpers/incidents";
import { reopen, resolve } from "../helpers/resolve-api";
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
const incidentRow = (incidentId = id) =>
  getDb().incident.findUniqueOrThrow({ where: { id: incidentId } });
const postmortems = () =>
  getDb().postmortem.findMany({ include: { sections: { orderBy: { key: "asc" } } } });
const entriesOfType = async (type: string) =>
  (await incidentData()).entries.filter((entry) => entry.type === type);

/** There is no section save yet (F07-T06), so the text is written to the database. */
async function writeSections() {
  const sections = await getDb().postmortemSection.findMany();
  for (const section of sections) {
    await getDb().postmortemSection.update({
      where: { id: section.id },
      data: { body: `Written ${section.key}`, version: 2, updatedById: member.user.id },
    });
  }
}

describe("resolving", () => {
  it("F07-TC01 records the time and moves the incident to the resolved list", async () => {
    const before = Date.now();
    const { status, body } = await resolve(other.cookie, id);

    expect(status).toBe(200);
    expect(body.incident).toMatchObject({ id, status: "resolved", revision: 2 });
    expect(Date.parse(body.incident.resolvedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(body.incident.resolvedAt)).toBeLessThanOrEqual(Date.now());
    const lists = (await list(member.cookie)).body;
    expect(lists.open).toEqual([]);
    expect(lists.resolved.map((item: { id: string }) => item.id)).toEqual([id]);
  });

  it("F07-TC13 creates one postmortem with four empty sections", async () => {
    await resolve(member.cookie, id);

    const all = await postmortems();
    expect(all).toHaveLength(1);
    expect(all[0]!.incidentId).toBe(id);
    expect(
      all[0]!.sections.map(({ key, body, version, updatedById }) => ({
        key,
        body,
        version,
        updatedById,
      })),
    ).toEqual(
      ["summary", "root_cause", "went_well", "to_improve"].map((key) => ({
        key,
        body: "",
        version: 1,
        updatedById: null,
      })),
    );
  });

  it("F07-TC03 adds an entry for resolve and reopen, raising the revision each time", async () => {
    const before = Date.now();
    const resolved = await resolve(member.cookie, id);
    const reopened = await reopen(other.cookie, id);

    expect([resolved.body.incident.revision, reopened.body.incident.revision]).toEqual([2, 3]);
    const { timeline } = (await getIncident(id))!;
    expect(timeline.map(({ type, details, author }) => ({ type, details, author }))).toMatchObject([
      { type: "incident_reopened", details: {}, author: ref(other) },
      { type: "incident_resolved", details: {}, author: ref(member) },
      { type: "declared" },
    ]);
    for (const entry of timeline.slice(0, 2)) {
      expect(Date.parse(entry.createdAt)).toBeGreaterThanOrEqual(before);
    }
  });

  it("F07-TC04 refuses to resolve a resolved incident and keeps the first time", async () => {
    await resolve(member.cookie, id);
    const before = await incidentData();

    const { status, body } = await resolve(other.cookie, id);
    expect(status).toBe(409);
    expect(body.error.code).toBe("incident_resolved");
    expect(await incidentData()).toEqual(before);
  });

  it("F07-TC04 lets one of two resolves sent at once through", async () => {
    const [first, second] = await queuedOnIncident(id, [
      () => resolve(member.cookie, id),
      () => resolve(other.cookie, id),
    ]);

    expect([first!.status, second!.status]).toEqual([200, 409]);
    expect(second!.body.error.code).toBe("incident_resolved");
    expect((await incidentRow()).resolvedAt?.toISOString()).toBe(first!.body.incident.resolvedAt);
    expect(await entriesOfType("incident_resolved")).toHaveLength(1);
    expect(await postmortems()).toHaveLength(1);
  });

  it("F07-TC19 keeps the written sections when resolved again", async () => {
    await resolve(member.cookie, id);
    await writeSections();
    const written = await postmortems();

    await reopen(member.cookie, id);
    expect((await resolve(member.cookie, id)).status).toBe(200);
    expect(await postmortems()).toEqual(written);
  });
});

describe("reopening", () => {
  it("F07-TC06 opens a SEV2 with its record intact and a new update period", async () => {
    await patch(member.cookie, id, { severity: "SEV2", version: 1 });
    await resolve(member.cookie, id);
    await writeSections();
    const before = { row: await incidentRow(), written: await postmortems() };
    const { entries } = await incidentData();

    const start = Date.now();
    const { status, body } = await reopen(member.cookie, id);
    expect(status).toBe(200);
    expect(body.incident).toMatchObject({ status: "open", resolvedAt: null });

    const row = await incidentRow();
    expect(row.majorSince!.getTime()).toBeGreaterThanOrEqual(start);
    expect(row.majorSince!.getTime()).toBeLessThanOrEqual(Date.now());
    expect(row).toEqual({
      ...before.row,
      status: "open",
      resolvedAt: null,
      majorSince: row.majorSince,
      revision: before.row.revision + 1,
    });
    expect(await postmortems()).toEqual(before.written);
    expect((await incidentData()).entries).toEqual(expect.arrayContaining(entries));
  });

  it("F07-TC07 leaves majorSince empty for a SEV3", async () => {
    await resolve(member.cookie, id);
    const { status, body } = await reopen(member.cookie, id);

    expect(status).toBe(200);
    expect(body.incident).toMatchObject({ status: "open", majorSince: null });
  });

  it("F07-TC08 refuses to reopen an open incident", async () => {
    const before = await incidentData();

    const { status, body } = await reopen(member.cookie, id);
    expect(status).toBe(409);
    expect(body.error.code).toBe("incident_open");
    expect(await incidentData()).toEqual(before);
  });
});
