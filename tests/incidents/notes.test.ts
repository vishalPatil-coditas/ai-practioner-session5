import { beforeEach, describe, expect, it } from "vitest";
import { getIncident } from "@/server/incidents/queries";
import { resetDb } from "../helpers/db";
import { createTestIncident } from "../helpers/incidents";
import { addNote, pictureData } from "../helpers/picture-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  id = (await createTestIncident(member.user)).id;
});

describe("notes and links", () => {
  it("F04-TC14 adds a note, and a bare address as a link", async () => {
    const before = Date.now();
    const author = { id: member.user.id, name: member.user.name };

    const note = await addNote(member.cookie, id, { text: " Paged the database team " });
    expect(note.status).toBe(201);
    expect(note.body.incident.revision).toBe(2);
    const link = await addNote(member.cookie, id, { text: "https://example.com/runbook" });
    expect(link.status).toBe(201);
    expect(link.body.incident.revision).toBe(3);

    const { timeline } = (await getIncident(id))!;
    expect(timeline.slice(0, 2)).toMatchObject([
      { type: "link", details: { text: "https://example.com/runbook" }, author },
      { type: "note", details: { text: "Paged the database team" }, author },
    ]);
    for (const entry of timeline.slice(0, 2)) {
      expect(Date.parse(entry.createdAt)).toBeGreaterThanOrEqual(before);
    }
  });

  it("F04-TC16 refuses an empty or too long note", async () => {
    const before = await pictureData();
    for (const text of ["", "  ", "a".repeat(5001)]) {
      const { status, body } = await addNote(member.cookie, id, { text });
      expect(status).toBe(422);
      expect(Object.keys(body.error.fields)).toEqual(["text"]);
    }
    expect(await pictureData()).toEqual(before);

    expect((await addNote(member.cookie, id, { text: "a".repeat(5000) })).status).toBe(201);
  });

  it("refuses a note that is only an unsafe address", async () => {
    const before = await pictureData();
    const { status, body } = await addNote(member.cookie, id, { text: " javascript:alert(1) " });
    expect(status).toBe(422);
    expect(Object.keys(body.error.fields)).toEqual(["text"]);
    expect(await pictureData()).toEqual(before);
  });
});
