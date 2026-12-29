import { beforeEach, describe, expect, it } from "vitest";
import {
  assignCommsOwner,
  assignLead,
  changeSeverity,
  declareIncident,
} from "@/server/incidents/service";
import { writeIncident } from "@/server/incidents/write";
import { resetDb } from "../helpers/db";
import { declare, incidentData, list, patch, read } from "../helpers/incident-api";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let viewer: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  viewer = await createTestUser({ role: "viewer" });
  id = (await createTestIncident(member.user)).id;
});

describe("reading", () => {
  it("F02-TC17 lists open and resolved incidents, newest first", async () => {
    const older = (await createTestIncident(member.user, { title: "Resolved first" })).id;
    const newer = (await createTestIncident(member.user, { title: "Resolved last" })).id;
    const latest = (await createTestIncident(member.user, { title: "Newest open" })).id;
    // Resolution order, not declaration order, decides the resolved list.
    await resolveTestIncident(newer, new Date("2026-01-02T00:00:00Z"));
    await resolveTestIncident(older, new Date("2026-01-01T00:00:00Z"));

    const { status, body } = await list(viewer.cookie);
    expect(status).toBe(200);
    expect(body.open.map((item: { id: string }) => item.id)).toEqual([latest, id]);
    expect(body.resolved.map((item: { id: string }) => item.id)).toEqual([newer, older]);
    expect(Object.keys(body.open[0]).sort()).toEqual(
      [
        "declaredAt",
        "id",
        "isPractice",
        "lead",
        "resolvedAt",
        "severity",
        "status",
        "title",
      ].sort(),
    );
  });

  it("lets a viewer read one incident and its timeline", async () => {
    const { status, body } = await read(viewer.cookie, id);
    expect(status).toBe(200);
    expect(body.incident.id).toBe(id);
    expect(body.timeline).toMatchObject([{ type: "declared" }]);
  });

  it("F02-TC25 answers 404 for an unknown incident", async () => {
    for (const result of [
      await read(member.cookie, "unknown"),
      await patch(member.cookie, "unknown", { severity: "SEV1", version: 1 }),
    ]) {
      expect(result.status).toBe(404);
      expect(result.body.error.code).toBe("not_found");
    }
  });
});

describe("access", () => {
  it("F02-TC19 refuses every write from a viewer", async () => {
    const before = await incidentData();

    expect((await declare(viewer.cookie, { title: "Down", severity: "SEV1" })).status).toBe(403);
    for (const change of [
      { severity: "SEV1" },
      { leadId: member.user.id },
      { commsOwnerId: member.user.id },
    ]) {
      expect((await patch(viewer.cookie, id, { ...change, version: 1 })).status).toBe(403);
    }

    // The services refuse on their own, however they are reached.
    const refused = { status: 403 };
    const actor = viewer.user;
    await expect(declareIncident(actor, { title: "Down", severity: "SEV1" })).rejects.toMatchObject(
      refused,
    );
    await expect(changeSeverity(actor, id, { severity: "SEV1", version: 1 })).rejects.toMatchObject(
      refused,
    );
    await expect(assignLead(actor, id, { leadId: actor.id, version: 1 })).rejects.toMatchObject(
      refused,
    );
    await expect(
      assignCommsOwner(actor, id, { commsOwnerId: null, version: 1 }),
    ).rejects.toMatchObject(refused);
    await expect(writeIncident({ actor, incidentId: id }, async () => {})).rejects.toMatchObject(
      refused,
    );
    expect(await incidentData()).toEqual(before);
  });

  it("F02-TC21 gives a signed-out caller no incident data", async () => {
    const before = await incidentData();
    for (const result of [
      await list(),
      await read(undefined, id),
      await declare(undefined, { title: "Down", severity: "SEV1" }),
      await patch(undefined, id, { severity: "SEV1", version: 1 }),
    ]) {
      expect(result.status).toBe(401);
      expect(Object.keys(result.body)).toEqual(["error"]);
      expect(JSON.stringify(result.body)).not.toContain("Checkout");
    }
    expect(await incidentData()).toEqual(before);
  });
});
