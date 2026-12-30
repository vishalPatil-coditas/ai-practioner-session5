import { beforeEach, describe, expect, it } from "vitest";
import { getIncident } from "@/server/incidents/queries";
import { listStatusUpdates } from "@/server/status/updates";
import { resetDb } from "../helpers/db";
import { incidentData } from "../helpers/incident-api";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
import { postUpdate, storedUpdates } from "../helpers/status-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let other: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  other = await createTestUser({ role: "admin" });
  id = (await createTestIncident(member.user)).id;
});

const ref = ({ user }: TestUser) => ({ id: user.id, name: user.name });
const everything = async () => ({ ...(await incidentData()), updates: await storedUpdates() });

describe("posting a status update", () => {
  it("F05-TC01 lists updates newest first, each with a timeline entry and a revision", async () => {
    const before = Date.now();
    const first = await postUpdate(member.cookie, id, { body: "Looking into it" });
    const second = await postUpdate(other.cookie, id, { body: "  Rolled back\nand watching " });
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(second.body.update).toMatchObject({
      body: "Rolled back\nand watching",
      author: ref(other),
    });

    const updates = await listStatusUpdates(id);
    expect(updates).toEqual([second.body.update, first.body.update]);
    expect(Date.parse(updates[1]!.createdAt)).toBeGreaterThanOrEqual(before);

    const { incident, timeline } = (await getIncident(id))!;
    expect(incident.revision).toBe(3);
    expect(timeline.map(({ type, details, author }) => ({ type, details, author }))).toMatchObject([
      {
        type: "status_update_posted",
        details: { updateId: second.body.update.id },
        author: ref(other),
      },
      {
        type: "status_update_posted",
        details: { updateId: first.body.update.id },
        author: ref(member),
      },
      { type: "declared" },
    ]);
  });

  it("F05-TC02 takes 1 to 5000 characters after trimming", async () => {
    for (const body of ["a", "b".repeat(5000)]) {
      expect((await postUpdate(member.cookie, id, { body })).status).toBe(201);
    }

    const before = await everything();
    for (const body of ["", "   \n\t ", "c".repeat(5001)]) {
      const { status, body: answer } = await postUpdate(member.cookie, id, { body });
      expect(status).toBe(422);
      expect(Object.keys(answer.error.fields)).toEqual(["body"]);
    }
    expect((await postUpdate(member.cookie, id, {})).status).toBe(422);
    expect(await everything()).toEqual(before);
  });

  it("F05-TC02 drops NUL characters, which the database cannot store", async () => {
    const pasted = await postUpdate(member.cookie, id, { body: "exit\u0000 code 1\u0000" });
    expect(pasted.status).toBe(201);
    expect(pasted.body.update.body).toBe("exit code 1");

    const before = await everything();
    const { status, body } = await postUpdate(member.cookie, id, { body: " \u0000\u0000 " });
    expect(status).toBe(422);
    expect(Object.keys(body.error.fields)).toEqual(["body"]);
    expect(await everything()).toEqual(before);
  });

  it("F05-TC03 refuses a viewer, no session, a resolved and an unknown incident", async () => {
    const viewer = await createTestUser({ role: "viewer" });
    const resolved = (await createTestIncident(member.user)).id;
    await resolveTestIncident(resolved);
    const before = await everything();

    const body = { body: "Still failing" };
    const results = [
      await postUpdate(viewer.cookie, id, body),
      await postUpdate(undefined, id, body),
      await postUpdate(member.cookie, resolved, body),
      await postUpdate(member.cookie, "unknown", body),
    ];
    expect(results.map((result) => [result.status, result.body.error.code])).toEqual([
      [403, "forbidden"],
      [401, "unauthorized"],
      [409, "incident_resolved"],
      [404, "not_found"],
    ]);
    expect(await everything()).toEqual(before);
  });
});
