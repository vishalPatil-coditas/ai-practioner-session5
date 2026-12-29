import { beforeEach, describe, expect, it } from "vitest";
import * as actions from "@/server/incidents/actions";
import * as attempts from "@/server/incidents/attempts";
import * as notes from "@/server/incidents/notes";
import * as picture from "@/server/incidents/picture";
import { resetDb } from "../helpers/db";
import { patch } from "../helpers/incident-api";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
import {
  addAction,
  addAttempt,
  addNote,
  patchAction,
  patchAttempt,
  pictureData,
} from "../helpers/picture-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let viewer: TestUser;
let id: string;
let attemptId: string;
let actionId: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  viewer = await createTestUser({ role: "viewer" });
  id = (await createTestIncident(member.user)).id;
  const attempt = await addAttempt(member.cookie, id, {
    description: "Restart",
    outcome: "unknown",
  });
  attemptId = attempt.body.attempt.id;
  const action = await addAction(member.cookie, id, {
    description: "Roll back",
    ownerId: member.user.id,
  });
  actionId = action.body.action.id;
});

/** Every write in F04's API table, each one valid for an open incident. */
function everyWrite(cookie: string | undefined, version = 1) {
  return [
    () => patch(cookie, id, { impact: "Payments fail", version }),
    () => patch(cookie, id, { understanding: "Bad deploy", version }),
    () => addAttempt(cookie, id, { description: "Scale up", outcome: "worked" }),
    () => patchAttempt(cookie, id, attemptId, { outcome: "worked", version }),
    () => addAction(cookie, id, { description: "Page the team", ownerId: member.user.id }),
    () => patchAction(cookie, id, actionId, { status: "done", version }),
    () => addNote(cookie, id, { text: "Still failing" }),
  ];
}

describe("who and when the current picture can be changed", () => {
  it("F04-TC17 refuses every write from a viewer and from a signed-out client", async () => {
    const before = await pictureData();
    for (const [cookie, status] of [
      [viewer.cookie, 403],
      [undefined, 401],
    ] as const) {
      for (const write of everyWrite(cookie)) expect((await write()).status).toBe(status);
    }

    // The services refuse on their own, however they are reached.
    const actor = viewer.user;
    for (const write of [
      () => picture.changeImpact(actor, id, { impact: "x", version: 1 }),
      () => picture.changeUnderstanding(actor, id, { understanding: "x", version: 1 }),
      () => attempts.addAttempt(actor, id, { description: "x", outcome: "worked" }),
      () => attempts.changeAttemptOutcome(actor, id, attemptId, { outcome: "worked", version: 1 }),
      () => actions.addAction(actor, id, { description: "x", ownerId: member.user.id }),
      () => actions.changeActionStatus(actor, id, actionId, { status: "done", version: 1 }),
      () => notes.addNote(actor, id, { text: "x" }),
    ]) {
      await expect(write()).rejects.toMatchObject({ status: 403 });
    }
    expect(await pictureData()).toEqual(before);
  });

  it("F04-TC18 refuses every write to a resolved incident", async () => {
    await resolveTestIncident(id);
    const before = await pictureData();

    for (const version of [1, 9]) {
      for (const write of everyWrite(member.cookie, version)) {
        const { status, body } = await write();
        expect(status).toBe(409);
        expect(body.error.code).toBe("incident_resolved");
      }
    }
    expect(await pictureData()).toEqual(before);
  });
});
