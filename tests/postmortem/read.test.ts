import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { patch } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { addAction, addAttempt, addNote } from "../helpers/picture-api";
import { exportFile, readPostmortem } from "../helpers/postmortem-api";
import { reopen, resolve } from "../helpers/resolve-api";
import { postUpdate } from "../helpers/status-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let owner: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  owner = await createTestUser();
  id = (await createTestIncident(member.user, { severity: "SEV2" })).id;
});

const ref = ({ user }: TestUser) => ({ id: user.id, name: user.name });

/** Something of every kind the postmortem reads, two where the order matters. */
async function fill() {
  const { cookie } = member;
  await patch(cookie, id, { commsOwnerId: owner.user.id, version: 1 });
  await patch(cookie, id, { impact: "Payments fail", version: 1 });
  await patch(cookie, id, { understanding: "A bad release", version: 1 });
  await addAttempt(cookie, id, { description: "Restart", outcome: "did_not_work" });
  await addAttempt(cookie, id, { description: "Roll back", outcome: "worked" });
  await addAction(cookie, id, { description: "Watch errors", ownerId: owner.user.id });
  await postUpdate(cookie, id, { body: "Looking into it" });
  await postUpdate(cookie, id, { body: "Fixed" });
  await addNote(cookie, id, { text: "https://example.com/graph" });
}

describe("reading a postmortem", () => {
  it("F07-TC13 returns every fact of a filled incident and four empty sections", async () => {
    await fill();
    const resolved = (await resolve(member.cookie, id)).body.incident;

    const { status, body } = await readPostmortem(member.cookie, id);

    expect(status).toBe(200);
    expect(body.incident).toEqual({
      ...resolved,
      durationSeconds: Math.floor(
        (Date.parse(resolved.resolvedAt) - Date.parse(resolved.declaredAt)) / 1000,
      ),
    });
    expect(body.incident).toMatchObject({
      severity: "SEV2",
      lead: ref(member),
      commsOwner: ref(owner),
      impact: "Payments fail",
      understanding: "A bad release",
    });
    expect(body.attempts).toMatchObject([
      { description: "Restart", outcome: "did_not_work", author: ref(member) },
      { description: "Roll back", outcome: "worked" },
    ]);
    expect(body.actions).toMatchObject([{ description: "Watch errors", owner: ref(owner) }]);
    expect(body.statusUpdates).toMatchObject([{ body: "Looking into it" }, { body: "Fixed" }]);
    const types = body.timeline.map((entry: { type: string }) => entry.type);
    expect(types).toHaveLength(11);
    expect([types[0], types.at(-2), types.at(-1)]).toEqual([
      "declared",
      "link",
      "incident_resolved",
    ]);
    const empty = { body: "", version: 1, updatedBy: null, updatedAt: expect.any(String) };
    expect(body.sections).toEqual({
      summary: empty,
      rootCause: empty,
      wentWell: empty,
      toImprove: empty,
    });
  });

  it("F07-TC13 reads and exports an incident with no records", async () => {
    await resolve(member.cookie, id);

    const { body } = await readPostmortem(member.cookie, id);
    expect([body.attempts, body.actions, body.statusUpdates]).toEqual([[], [], []]);
    expect(body.incident).toMatchObject({ commsOwner: null, impact: "", understanding: "" });

    const { text } = await exportFile(member.cookie, id);
    expect(text).toContain("## Impact\n\nNot written yet.");
    expect(text).toContain("## Attempted fixes\n\nNone recorded");
    expect(text).toContain("## Actions\n\nNone recorded");
    expect(text).toContain("## Status updates\n\nNone recorded");
    expect(text).toContain("| Communications owner | Unfilled |");
  });

  it("F07-TC14 answers 404 before the first resolve and for an unknown incident", async () => {
    for (const incidentId of [id, "unknown", "bad\0id"]) {
      const read = await readPostmortem(member.cookie, incidentId);
      expect(read.status).toBe(404);
      expect(read.body.error.code).toBe("not_found");
      const file = await exportFile(member.cookie, incidentId);
      expect(file.status).toBe(404);
      expect(JSON.parse(file.text).error.code).toBe("not_found");
    }
  });

  it("F07-TC16 shows the record as it is now after a reopen and a second resolve", async () => {
    await resolve(member.cookie, id);
    await reopen(member.cookie, id);

    const reopened = (await readPostmortem(member.cookie, id)).body.incident;
    expect(reopened).toMatchObject({ status: "open", resolvedAt: null, durationSeconds: null });

    await patch(member.cookie, id, { severity: "SEV1", version: 1 });
    await patch(member.cookie, id, { impact: "Everything is down", version: 1 });
    await getDb().incident.update({
      where: { id },
      data: { declaredAt: new Date(Date.now() - 3_600_000) },
    });
    await resolve(member.cookie, id);

    const { incident } = (await readPostmortem(member.cookie, id)).body;
    expect(incident).toMatchObject({ severity: "SEV1", impact: "Everything is down" });
    expect(incident.durationSeconds).toBeGreaterThanOrEqual(3600);
    expect(incident.durationSeconds).toBeLessThan(3660);
  });

  it("names people in the record who have since been deactivated", async () => {
    await fill();
    await resolve(member.cookie, id);
    await getDb().user.update({ where: { id: owner.user.id }, data: { banned: true } });

    const { body } = await readPostmortem(member.cookie, id);
    expect(body.incident.commsOwner).toEqual({ ...ref(owner), active: false });
    const { text } = await exportFile(member.cookie, id);
    expect(text).toContain(`| Communications owner | ${owner.user.name} (deactivated) |`);
    expect(text).toContain(`owner ${owner.user.name} (deactivated)`);
  });
});
