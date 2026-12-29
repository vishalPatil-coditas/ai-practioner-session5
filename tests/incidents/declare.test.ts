import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { declareIncident } from "@/server/incidents/service";
import { resetDb } from "../helpers/db";
import { declare, incidentData, patch } from "../helpers/incident-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
});

describe("declaring", () => {
  it("F02-TC01 opens an incident from a title and a severity", async () => {
    const { status, body } = await declare(member.cookie, {
      title: "Checkout is failing",
      severity: "SEV3",
    });
    expect(status).toBe(201);
    expect(body.incident).toEqual({
      id: expect.any(String),
      title: "Checkout is failing",
      severity: "SEV3",
      status: "open",
      isPractice: false,
      lead: { id: member.user.id, name: member.user.name, active: true },
      commsOwner: null,
      declaredAt: expect.any(String),
      resolvedAt: null,
      majorSince: null,
      revision: 1,
      severityVersion: 1,
      leadVersion: 1,
      commsOwnerVersion: 1,
      impact: "",
      understanding: "",
      impactVersion: 1,
      understandingVersion: 1,
    });
  });

  it("F02-TC02 creates nothing without a usable title and severity", async () => {
    for (const [body, field] of [
      [{ title: "", severity: "SEV1" }, "title"],
      [{ title: "   ", severity: "SEV1" }, "title"],
      [{ title: "x".repeat(151), severity: "SEV1" }, "title"],
      [{ severity: "SEV1" }, "title"],
      [{ title: "Down" }, "severity"],
      [{ title: "Down", severity: "SEV4" }, "severity"],
    ] as const) {
      const result = await declare(member.cookie, body);
      expect(result.status).toBe(422);
      expect(Object.keys(result.body.error.fields)).toEqual([field]);
    }
    expect(await incidentData()).toEqual({ incidents: [], entries: [] });
  });

  it("F02-TC03 trims a title of 1 and of 150 characters", async () => {
    for (const title of ["x", "y".repeat(150)]) {
      const { status, body } = await declare(member.cookie, {
        title: `  ${title}  `,
        severity: "SEV2",
      });
      expect(status).toBe(201);
      expect(body.incident.title).toBe(title);
    }
  });

  it("F02-TC04 makes the declarer lead unless another member is named", async () => {
    const other = await createTestUser({ role: "admin" });
    const own = await declare(member.cookie, { title: "One", severity: "SEV1" });
    expect(own.body.incident.lead.id).toBe(member.user.id);

    const named = await declare(member.cookie, {
      title: "Two",
      severity: "SEV1",
      leadId: other.user.id,
    });
    expect(named.body.incident.lead).toEqual({
      id: other.user.id,
      name: other.user.name,
      active: true,
    });
  });

  it("F02-TC05 refuses a role for anyone who is not an active member", async () => {
    const people = [
      (await createTestUser({ role: "viewer" })).user.id,
      (await createTestUser({ state: "deactivated" })).user.id,
      (await createTestUser({ state: "invited" })).user.id,
      "unknown",
    ];
    const { body } = await declare(member.cookie, { title: "Down", severity: "SEV1" });
    const before = await incidentData();

    for (const id of people) {
      for (const [result, field] of [
        [await declare(member.cookie, { title: "Down", severity: "SEV1", leadId: id }), "leadId"],
        [await patch(member.cookie, body.incident.id, { leadId: id, version: 1 }), "leadId"],
        [
          await patch(member.cookie, body.incident.id, { commsOwnerId: id, version: 1 }),
          "commsOwnerId",
        ],
      ] as const) {
        expect(result.status).toBe(422);
        expect(Object.keys(result.body.error.fields)).toEqual([field]);
      }
    }
    expect(await incidentData()).toEqual(before);
  });

  it("F02-TC11 tracks majorSince from declaration through severity changes", async () => {
    const major = await declareIncident(member.user, { title: "Major", severity: "SEV1" });
    expect(major.majorSince).toBe(major.declaredAt);

    const minor = await declareIncident(member.user, { title: "Minor", severity: "SEV3" });
    expect(minor.majorSince).toBeNull();

    const before = Date.now();
    const raised = await patch(member.cookie, minor.id, { severity: "SEV2", version: 1 });
    const since = raised.body.incident.majorSince;
    expect(Date.parse(since)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(since)).toBeLessThanOrEqual(Date.now());

    const higher = await patch(member.cookie, minor.id, { severity: "SEV1", version: 2 });
    expect(higher.body.incident.majorSince).toBe(since);

    const lowered = await patch(member.cookie, minor.id, { severity: "SEV3", version: 3 });
    expect(lowered.body.incident.majorSince).toBeNull();
    const row = await getDb().incident.findUniqueOrThrow({ where: { id: minor.id } });
    expect(row.majorSince).toBeNull();
  });
});
