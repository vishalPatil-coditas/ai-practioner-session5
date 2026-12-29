import { beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "../helpers/db";
import { declare, patch } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { addAction, addAttempt, addNote, pictureData } from "../helpers/picture-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  id = (await createTestIncident(member.user)).id;
});

describe("text the database cannot hold", () => {
  it("refuses a null character on the field and stores nothing", async () => {
    const text = "a\u0000b";
    const owner = member.user.id;
    const before = await pictureData();

    for (const [field, send] of [
      ["title", () => declare(member.cookie, { title: text, severity: "SEV3" })],
      ["leadId", () => declare(member.cookie, { title: "Down", severity: "SEV3", leadId: text })],
      ["leadId", () => patch(member.cookie, id, { leadId: text, version: 1 })],
      ["commsOwnerId", () => patch(member.cookie, id, { commsOwnerId: text, version: 1 })],
      ["impact", () => patch(member.cookie, id, { impact: text, version: 1 })],
      ["understanding", () => patch(member.cookie, id, { understanding: text, version: 1 })],
      [
        "description",
        () => addAttempt(member.cookie, id, { description: text, outcome: "worked" }),
      ],
      ["description", () => addAction(member.cookie, id, { description: text, ownerId: owner })],
      ["ownerId", () => addAction(member.cookie, id, { description: "Restart", ownerId: text })],
      ["text", () => addNote(member.cookie, id, { text })],
    ] as const) {
      const { status, body } = await send();
      expect({ field, status }).toEqual({ field, status: 422 });
      expect(Object.keys(body.error.fields)).toEqual([field]);
    }
    expect(await pictureData()).toEqual(before);
  });
});
