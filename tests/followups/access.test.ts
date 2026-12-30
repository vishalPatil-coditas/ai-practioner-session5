import { beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "../helpers/db";
import {
  addFollowUp,
  followUpData,
  listFollowUps,
  patchFollowUp,
  postmortemIncident,
} from "../helpers/follow-up-api";
import { readPostmortem } from "../helpers/postmortem-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let viewer: TestUser;
let id: string;
let followUpId: string;
let input: object;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  viewer = await createTestUser({ role: "viewer" });
  id = await postmortemIncident({ ...member.user, cookie: member.cookie });
  input = { description: "Secret plan", ownerId: member.user.id, dueDate: "2027-05-01" };
  followUpId = (await addFollowUp(member.cookie, id, input)).body.followUp.id;
});

const done = { done: true, version: 1 };

describe("follow-up access", () => {
  it("F08-TC19 lets a viewer read but neither add nor complete", async () => {
    const before = await followUpData();

    for (const result of [
      await addFollowUp(viewer.cookie, id, input),
      await patchFollowUp(viewer.cookie, id, followUpId, done),
    ]) {
      expect(result.status).toBe(403);
      expect(result.body.error.code).toBe("forbidden");
    }
    expect(await followUpData()).toEqual(before);

    const list = await listFollowUps(viewer.cookie);
    const postmortem = await readPostmortem(viewer.cookie, id);
    expect([list.status, postmortem.status]).toEqual([200, 200]);
    expect(list.body.items).toHaveLength(1);
    expect(postmortem.body.followUps).toHaveLength(1);
  });

  it("F08-TC20 gives no data without a session", async () => {
    const before = await followUpData();

    for (const result of [
      await addFollowUp(undefined, id, input),
      await patchFollowUp(undefined, id, followUpId, done),
      await listFollowUps(),
      await readPostmortem(undefined, id),
    ]) {
      expect(result.status).toBe(401);
      expect(Object.keys(result.body)).toEqual(["error"]);
    }
    expect(await followUpData()).toEqual(before);
  });

  it("F08-TC20 refuses a write from another origin", async () => {
    const before = await followUpData();

    for (const origin of ["https://evil.example", null]) {
      expect((await addFollowUp(member.cookie, id, input, origin)).status).toBe(403);
      expect((await patchFollowUp(member.cookie, id, followUpId, done, origin)).status).toBe(403);
    }
    expect(await followUpData()).toEqual(before);
  });

  it("F08-TC20 does not find a follow-up under another incident", async () => {
    const other = await postmortemIncident({ ...member.user, cookie: member.cookie });
    const before = await followUpData();

    for (const incidentId of [other, "unknown"]) {
      const result = await patchFollowUp(member.cookie, incidentId, followUpId, done);
      expect(result.status).toBe(404);
      expect(result.body.error.code).toBe("not_found");
    }
    expect(await followUpData()).toEqual(before);
  });
});
