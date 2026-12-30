import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { reopenIncident, resolveIncident } from "@/server/incidents/resolve";
import { resetDb } from "../helpers/db";
import { incidentData } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { reopen, resolve } from "../helpers/resolve-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let viewer: TestUser;
let openId: string;
let resolvedId: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  viewer = await createTestUser({ role: "viewer" });
  openId = (await createTestIncident(member.user)).id;
  resolvedId = (await createTestIncident(member.user)).id;
  await resolveIncident(member.user, resolvedId);
});

const data = async () => ({
  ...(await incidentData()),
  postmortems: await getDb().postmortem.findMany(),
});

describe("resolve and reopen access", () => {
  it("F07-TC21 refuses both from a viewer", async () => {
    const before = await data();

    expect((await resolve(viewer.cookie, openId)).status).toBe(403);
    expect((await reopen(viewer.cookie, resolvedId)).status).toBe(403);
    // The services refuse on their own, however they are reached.
    await expect(resolveIncident(viewer.user, openId)).rejects.toMatchObject({ status: 403 });
    await expect(reopenIncident(viewer.user, resolvedId)).rejects.toMatchObject({ status: 403 });
    expect(await data()).toEqual(before);
  });

  it("F07-TC22 refuses both without a session or from another origin", async () => {
    const before = await data();

    for (const result of [await resolve(undefined, openId), await reopen(undefined, resolvedId)]) {
      expect(result.status).toBe(401);
      expect(Object.keys(result.body)).toEqual(["error"]);
    }
    for (const origin of ["https://evil.example", null]) {
      expect((await resolve(member.cookie, openId, origin)).status).toBe(403);
      expect((await reopen(member.cookie, resolvedId, origin)).status).toBe(403);
    }
    expect(await data()).toEqual(before);
  });

  it("answers 404 for an unknown incident", async () => {
    for (const result of [
      await resolve(member.cookie, "unknown"),
      await reopen(member.cookie, "unknown"),
    ]) {
      expect(result.status).toBe(404);
      expect(result.body.error.code).toBe("not_found");
    }
  });
});
