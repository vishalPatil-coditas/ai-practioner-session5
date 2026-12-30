import { beforeEach, describe, expect, it } from "vitest";
import { getIncident } from "@/server/incidents/queries";
import { resetDb } from "../helpers/db";
import { read } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { addAttempt, patchAttempt, pictureData } from "../helpers/picture-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  id = (await createTestIncident(member.user)).id;
});

const ref = ({ user }: TestUser) => ({ id: user.id, name: user.name });

describe("attempted fixes", () => {
  it("F04-TC07 adds one with each outcome and lists them oldest first", async () => {
    const before = Date.now();
    const outcomes = ["worked", "did_not_work", "unknown"];
    for (const outcome of outcomes) {
      const { status, body } = await addAttempt(member.cookie, id, {
        description: ` Restart: ${outcome} `,
        outcome,
      });
      expect(status).toBe(201);
      expect(body.attempt).toMatchObject({
        description: `Restart: ${outcome}`,
        outcome,
        author: ref(member),
        version: 1,
      });
      expect(Date.parse(body.attempt.createdAt)).toBeGreaterThanOrEqual(before);
    }

    const { body } = await read(member.cookie, id);
    expect(body.attempts.map((attempt: { outcome: string }) => attempt.outcome)).toEqual(outcomes);
    expect(body.incident.revision).toBe(4);

    const { timeline, attempts } = (await getIncident(id))!;
    expect(timeline.slice(0, 3).reverse()).toMatchObject(
      attempts.map(({ id: attemptId, description, outcome }) => ({
        type: "attempt_added",
        details: { attemptId, description, outcome },
        author: ref(member),
      })),
    );
  });

  it("F04-TC08 refuses a bad description or outcome", async () => {
    const before = await pictureData();
    for (const [input, field] of [
      [{ description: "  ", outcome: "worked" }, "description"],
      [{ description: "a".repeat(501), outcome: "worked" }, "description"],
      [{ description: "Restart", outcome: "maybe" }, "outcome"],
      [{ description: "Restart" }, "outcome"],
    ] as const) {
      const { status, body } = await addAttempt(member.cookie, id, input);
      expect(status).toBe(422);
      expect(Object.keys(body.error.fields)).toEqual([field]);
    }
    expect(await pictureData()).toEqual(before);

    const longest = { description: "a".repeat(500), outcome: "unknown" };
    expect((await addAttempt(member.cookie, id, longest)).status).toBe(201);
  });

  it("F04-TC09 changes the outcome once per version", async () => {
    const added = await addAttempt(member.cookie, id, {
      description: "Restart",
      outcome: "unknown",
    });
    const attemptId = added.body.attempt.id;

    const saved = await patchAttempt(member.cookie, id, attemptId, {
      outcome: "worked",
      version: 1,
    });
    expect(saved.status).toBe(200);
    expect(saved.body.attempt).toMatchObject({ outcome: "worked", version: 2 });
    expect((await getIncident(id))!.timeline[0]).toMatchObject({
      type: "attempt_outcome_changed",
      details: { attemptId, description: "Restart", old: "unknown", new: "worked" },
      author: ref(member),
    });

    const before = await pictureData();
    const stale = await patchAttempt(member.cookie, id, attemptId, {
      outcome: "did_not_work",
      version: 1,
    });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({
      code: "conflict",
      current: { value: "worked", version: 2 },
    });
    expect(await pictureData()).toEqual(before);

    const same = await patchAttempt(member.cookie, id, attemptId, {
      outcome: "worked",
      version: 2,
    });
    expect(same.status).toBe(200);
    expect(await pictureData()).toEqual(before);
  });
});
