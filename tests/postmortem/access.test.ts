import { beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "../helpers/db";
import { incidentData } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { exportFile, readPostmortem, saveSection, storedSections } from "../helpers/postmortem-api";
import { reopen, resolve } from "../helpers/resolve-api";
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
  await resolve(member.cookie, id);
});

const data = async () => ({ ...(await incidentData()), sections: await storedSections() });
const save = { summary: "Text", version: 1 };

describe("postmortem access", () => {
  it("F07-TC21 lets a viewer read and export but change nothing", async () => {
    const before = await data();

    expect((await readPostmortem(viewer.cookie, id)).status).toBe(200);
    expect((await exportFile(viewer.cookie, id)).status).toBe(200);
    for (const result of [
      await saveSection(viewer.cookie, id, save),
      await reopen(viewer.cookie, id),
      await resolve(viewer.cookie, id),
    ]) {
      expect(result.status).toBe(403);
      expect(result.body.error.code).toBe("forbidden");
    }
    expect(await data()).toEqual(before);
  });

  it("F07-TC22 gives no data without a session", async () => {
    const before = await data();
    const file = await exportFile(undefined, id);

    for (const result of [
      await resolve(undefined, id),
      await reopen(undefined, id),
      await readPostmortem(undefined, id),
      await saveSection(undefined, id, save),
      { status: file.status, body: JSON.parse(file.text) },
    ]) {
      expect(result.status).toBe(401);
      expect(Object.keys(result.body)).toEqual(["error"]);
    }
    expect(await data()).toEqual(before);
  });

  it("F07-TC22 refuses a write from another origin", async () => {
    const before = await data();

    for (const origin of ["https://evil.example", null]) {
      expect((await saveSection(member.cookie, id, save, origin)).status).toBe(403);
      expect((await reopen(member.cookie, id, origin)).status).toBe(403);
      expect((await resolve(member.cookie, id, origin)).status).toBe(403);
    }
    expect(await data()).toEqual(before);
  });
});
