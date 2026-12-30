import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { getIncident } from "@/server/incidents/queries";
import { resetDb } from "../helpers/db";
import { read } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import {
  addAction,
  addAttempt,
  patchAction,
  patchAttempt,
  pictureData,
} from "../helpers/picture-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let admin: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  admin = await createTestUser({ role: "admin" });
  id = (await createTestIncident(member.user)).id;
});

const ref = ({ user }: TestUser) => ({ id: user.id, name: user.name });

async function addTestAction(owner: TestUser = admin): Promise<string> {
  const { body } = await addAction(member.cookie, id, {
    description: "Roll back",
    ownerId: owner.user.id,
  });
  return body.action.id;
}

const deactivate = ({ user }: TestUser) =>
  getDb().user.update({ where: { id: user.id }, data: { banned: true } });

describe("actions", () => {
  it("F04-TC10 adds actions owned by a member and by an admin, as to do", async () => {
    for (const owner of [member, admin]) {
      const { status, body } = await addAction(member.cookie, id, {
        description: "Roll back",
        ownerId: owner.user.id,
      });
      expect(status).toBe(201);
      expect(body.action).toMatchObject({
        description: "Roll back",
        owner: { ...ref(owner), active: true },
        status: "todo",
        createdBy: ref(member),
        version: 1,
      });
    }

    const { timeline, actions, incident } = (await getIncident(id))!;
    expect(incident.revision).toBe(3);
    expect(actions.map((action) => action.owner.id)).toEqual([member.user.id, admin.user.id]);
    expect(timeline.slice(0, 2).reverse()).toMatchObject(
      actions.map(({ id: actionId, description, owner }) => ({
        type: "action_added",
        details: { actionId, description, owner: { id: owner.id, name: owner.name } },
        author: ref(member),
      })),
    );
    expect((await read(member.cookie, id)).body.actions).toEqual(actions);
  });

  it("F04-TC11 refuses an action without an active member as owner", async () => {
    const viewer = await createTestUser({ role: "viewer" });
    const deactivated = await createTestUser({ state: "deactivated" });
    const invited = await createTestUser({ state: "invited" });
    const before = await pictureData();

    for (const ownerId of [
      undefined,
      "",
      viewer.user.id,
      deactivated.user.id,
      invited.user.id,
      "unknown",
    ]) {
      const { status, body } = await addAction(member.cookie, id, {
        description: "Roll back",
        ownerId,
      });
      expect(status).toBe(422);
      expect(body.error.fields).toEqual({ ownerId: "Choose an active member." });
    }
    expect(await pictureData()).toEqual(before);
  });

  it("refuses an empty or too long description", async () => {
    const before = await pictureData();
    for (const description of ["  ", "a".repeat(501)]) {
      const { status, body } = await addAction(member.cookie, id, {
        description,
        ownerId: admin.user.id,
      });
      expect(status).toBe(422);
      expect(Object.keys(body.error.fields)).toEqual(["description"]);
    }
    expect(await pictureData()).toEqual(before);
  });

  it("F04-TC12 moves through the statuses and refuses a stale one", async () => {
    const actionId = await addTestAction();

    let from = "todo";
    let version = 1;
    for (const status of ["in_progress", "done", "todo"]) {
      const saved = await patchAction(member.cookie, id, actionId, { status, version });
      expect(saved.status).toBe(200);
      expect(saved.body.action).toMatchObject({ status, version: version + 1 });
      expect((await getIncident(id))!.timeline[0]).toMatchObject({
        type: "action_status_changed",
        details: { actionId, description: "Roll back", old: from, new: status },
        author: ref(member),
      });
      from = status;
      version += 1;
    }

    const before = await pictureData();
    const stale = await patchAction(member.cookie, id, actionId, { status: "done", version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({
      code: "conflict",
      current: { value: "todo", version: 4 },
    });
    expect(
      (await patchAction(member.cookie, id, actionId, { status: "todo", version })).status,
    ).toBe(200);
    expect(await pictureData()).toEqual(before);
  });

  it("F04-TC13 does not reach an action or attempted fix through another incident", async () => {
    const actionId = await addTestAction();
    const added = await addAttempt(member.cookie, id, {
      description: "Restart",
      outcome: "unknown",
    });
    const elsewhere = (await createTestIncident(member.user, { title: "Other" })).id;
    const before = await pictureData();

    for (const result of [
      await patchAction(member.cookie, elsewhere, actionId, { status: "done", version: 1 }),
      await patchAttempt(member.cookie, elsewhere, added.body.attempt.id, {
        outcome: "worked",
        version: 1,
      }),
      await patchAction(member.cookie, id, "unknown", { status: "done", version: 1 }),
      await patchAttempt(member.cookie, id, "unknown", { outcome: "worked", version: 1 }),
    ]) {
      expect(result.status).toBe(404);
      expect(result.body.error.code).toBe("not_found");
    }
    expect(await pictureData()).toEqual(before);
  });

  it("F04-TC13 keeps a deactivated owner's action, whose status can still change", async () => {
    const actionId = await addTestAction();
    await deactivate(admin);

    const { status, body } = await patchAction(member.cookie, id, actionId, {
      status: "done",
      version: 1,
    });
    expect(status).toBe(200);
    expect(body.action.owner).toEqual({ ...ref(admin), active: false });
  });
});
