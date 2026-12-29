import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { getIncident } from "@/server/incidents/queries";
import { resetDb } from "../helpers/db";
import { incidentData, patch } from "../helpers/incident-api";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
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

describe("changing an incident", () => {
  it("F02-TC06 changes the lead", async () => {
    const { status, body } = await patch(member.cookie, id, {
      leadId: other.user.id,
      version: 1,
    });
    expect(status).toBe(200);
    expect(body.incident).toMatchObject({
      lead: { ...ref(other), active: true },
      leadVersion: 2,
      revision: 2,
      severityVersion: 1,
      commsOwnerVersion: 1,
    });
  });

  it("F02-TC07 sets the communications owner, to the lead too, and clears it", async () => {
    let version = 1;
    for (const owner of [other.user.id, member.user.id, null]) {
      const { status, body } = await patch(member.cookie, id, { commsOwnerId: owner, version });
      expect(status).toBe(200);
      expect(body.incident.commsOwner?.id ?? null).toBe(owner);
      version = body.incident.commsOwnerVersion;
    }
    expect(version).toBe(4);
  });

  it("F02-TC12 adds one entry for the declaration and for each change, newest first", async () => {
    const before = Date.now();
    await patch(member.cookie, id, { severity: "SEV1", version: 1 });
    await patch(other.cookie, id, { leadId: other.user.id, version: 1 });
    await patch(member.cookie, id, { commsOwnerId: member.user.id, version: 1 });

    const { timeline } = (await getIncident(id))!;
    expect(timeline.map(({ type, details, author }) => ({ type, details, author }))).toEqual([
      {
        type: "comms_owner_changed",
        details: { from: null, to: ref(member) },
        author: ref(member),
      },
      {
        type: "lead_changed",
        details: { from: ref(member), to: ref(other) },
        author: ref(other),
      },
      { type: "severity_changed", details: { from: "SEV3", to: "SEV1" }, author: ref(member) },
      {
        type: "declared",
        details: { severity: "SEV3", lead: ref(member), isPractice: false },
        author: ref(member),
      },
    ]);
    for (const entry of timeline.slice(0, 3)) {
      expect(Date.parse(entry.createdAt)).toBeGreaterThanOrEqual(before);
    }
  });

  it("F02-TC14 saves nothing when the current value is chosen", async () => {
    const before = await incidentData();
    for (const change of [
      { severity: "SEV3" },
      { leadId: member.user.id },
      { commsOwnerId: null },
    ]) {
      const { status, body } = await patch(member.cookie, id, { ...change, version: 1 });
      expect(status).toBe(200);
      expect(body.incident).toMatchObject({
        revision: 1,
        severityVersion: 1,
        leadVersion: 1,
        commsOwnerVersion: 1,
      });
    }
    expect(await incidentData()).toEqual(before);
  });

  it.each([
    ["severity", "SEV1", "SEV2"],
    ["leadId", "other", "member"],
    ["commsOwnerId", "other", "member"],
  ])("refuses an out-of-date %s and returns the current value", async (field, first, second) => {
    const people: Record<string, string> = { member: member.user.id, other: other.user.id };
    const value = (name: string) => people[name] ?? name;
    await patch(member.cookie, id, { [field]: value(first), version: 1 });
    const before = await incidentData();

    const stale = await patch(member.cookie, id, { [field]: value(second), version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({
      code: "conflict",
      current: { value: value(first), version: 2 },
    });
    expect(await incidentData()).toEqual(before);
  });

  it("keeps a deactivated holder, marked inactive, until they are replaced", async () => {
    await getDb().user.update({ where: { id: member.user.id }, data: { banned: true } });
    expect((await getIncident(id))!.incident.lead).toEqual({ ...ref(member), active: false });

    const { status } = await patch(other.cookie, id, { leadId: other.user.id, version: 1 });
    expect(status).toBe(200);
  });

  it("F02-TC22 refuses every change to a resolved incident", async () => {
    await resolveTestIncident(id);
    const before = await incidentData();

    for (const change of [
      { severity: "SEV1" },
      { leadId: other.user.id },
      { commsOwnerId: other.user.id },
    ]) {
      for (const version of [1, 9]) {
        const { status, body } = await patch(member.cookie, id, { ...change, version });
        expect(status).toBe(409);
        expect(body.error.code).toBe("incident_resolved");
      }
    }
    expect(await incidentData()).toEqual(before);
  });

  it("F02-TC27 takes exactly one known field with its version", async () => {
    const before = await incidentData();
    for (const body of [
      { severity: "SEV1", leadId: other.user.id, version: 1 },
      {},
      { version: 1 },
      { title: "New title", version: 1 },
      { severity: "SEV1", version: 1, isPractice: true },
      { severity: "SEV1" },
      { leadId: null, version: 1 },
    ]) {
      expect((await patch(member.cookie, id, body)).status).toBe(422);
    }
    expect(await incidentData()).toEqual(before);
  });
});
