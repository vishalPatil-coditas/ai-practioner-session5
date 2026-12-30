import { beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "../helpers/db";
import { declare, patch, read } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { addAction, addAttempt, addNote } from "../helpers/picture-api";
import { postUpdate } from "../helpers/status-api";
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
  it("is saved without null characters and half surrogate pairs", async () => {
    const text = "a\u0000b\ud800c";
    const clean = "ab\ufffdc";

    const declared = await declare(member.cookie, { title: text, severity: "SEV3" });
    expect(declared.body.incident.title).toBe(clean);
    const impact = await patch(member.cookie, id, { impact: text, version: 1 });
    expect(impact.body.incident.impact).toBe(clean);
    const attempt = await addAttempt(member.cookie, id, { description: text, outcome: "worked" });
    expect(attempt.body.attempt.description).toBe(clean);
    expect((await addNote(member.cookie, id, { text })).status).toBe(201);
    expect((await postUpdate(member.cookie, id, { body: text })).body.update.body).toBe(clean);
  });

  it("counts as empty when nothing else is left", async () => {
    expect((await addNote(member.cookie, id, { text: "\u0000 " })).status).toBe(422);
  });

  it("is refused or not found as an ID", async () => {
    const action = { description: "Restart", ownerId: "a\u0000b" };
    expect((await addAction(member.cookie, id, action)).status).toBe(422);
    expect((await read(member.cookie, "a\u0000b")).status).toBe(404);
  });
});
