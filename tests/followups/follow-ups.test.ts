import { autoImplementMethods } from "next/dist/server/route-modules/app-route/helpers/auto-implement-methods";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { listFollowUps as listAt } from "@/server/followups/queries";
import { completeFollowUp } from "@/server/followups/service";
import { deactivateUser } from "@/server/users/service";
import { resetDb } from "../helpers/db";
import {
  addFollowUp,
  followUpRoute,
  followUpsRoute,
  listFollowUps,
  listRoute,
  patchFollowUp,
  postmortemIncident,
  storedFollowUps,
} from "../helpers/follow-up-api";
import { queuedOnIncident } from "../helpers/incident-lock";
import { createTestIncident } from "../helpers/incidents";
import { exportFile, readPostmortem } from "../helpers/postmortem-api";
import { reopen, resolve } from "../helpers/resolve-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

/** Far enough either way that no test depends on the day it runs. */
const PAST = "2001-05-01";
const FUTURE = "2999-05-01";

let member: TestUser;
let owner: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  owner = await createTestUser();
  id = await postmortemIncident({ ...member.user, cookie: member.cookie });
});

const input = (overrides: object = {}) => ({
  description: "Add an alert on queue depth",
  ownerId: owner.user.id,
  dueDate: FUTURE,
  ...overrides,
});

async function added(overrides: object = {}, incidentId = id) {
  const { status, body } = await addFollowUp(member.cookie, incidentId, input(overrides));
  expect(status).toBe(201);
  return body.followUp;
}

const done = (followUpId: string, version = 1, cookie = member.cookie, incidentId = id) =>
  patchFollowUp(cookie, incidentId, followUpId, { done: true, version });

const revision = async (incidentId = id) =>
  (await getDb().incident.findUniqueOrThrow({ where: { id: incidentId } })).revision;

const entries = () =>
  getDb().timelineEntry.findMany({
    where: { type: { in: ["follow_up_added", "follow_up_done"] } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

describe("adding a follow-up", () => {
  it("F08-TC01 lists it on the postmortem and among all follow-ups as open", async () => {
    const followUp = await added({ description: "  Add an alert  " });

    expect(followUp).toEqual({
      id: expect.any(String),
      description: "Add an alert",
      owner: { id: owner.user.id, name: owner.user.name, active: true },
      dueDate: FUTURE,
      completedAt: null,
      state: "open",
      version: 1,
    });
    expect((await readPostmortem(member.cookie, id)).body.followUps).toEqual([followUp]);
    const { status, body } = await listFollowUps(member.cookie);
    expect(status).toBe(200);
    expect(body).toEqual({
      today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      items: [
        {
          ...followUp,
          incident: { id, title: "Checkout is failing", isPractice: false },
        },
      ],
      onTime: { onTime: 0, pastDue: 0, percent: null },
    });
    expect(await storedFollowUps()).toMatchObject([
      { createdById: member.user.id, completedById: null },
    ]);
    expect((await exportFile(member.cookie, id)).text).toContain(
      `- Open · due ${FUTURE} · owner ${owner.user.name}\\\n  Add an alert\n`,
    );
  });

  it.each([
    ["description", { description: undefined }],
    ["description", { description: "   " }],
    ["description", { description: "\0" }],
    ["description", { description: "two\nlines" }],
    ["description", { description: "two\u2028lines" }],
    ["description", { description: "a".repeat(501) }],
    ["ownerId", { ownerId: undefined }],
    ["ownerId", { ownerId: "" }],
    ["dueDate", { dueDate: undefined }],
    ["dueDate", { dueDate: "" }],
    ["dueDate", { dueDate: "2027-02-31" }],
    ["dueDate", { dueDate: "2027-02-29" }],
    ["dueDate", { dueDate: "2027-13-01" }],
    ["dueDate", { dueDate: "0000-01-01" }],
    ["dueDate", { dueDate: "01/02/2027" }],
    ["dueDate", { dueDate: "2027-02-01T00:00:00Z" }],
  ])("F08-TC02 refuses a bad %s: %j", async (field, overrides) => {
    const before = await revision();

    const { status, body } = await addFollowUp(member.cookie, id, input(overrides));

    expect(status).toBe(422);
    expect(Object.keys(body.error.fields)).toEqual([field]);
    expect(await storedFollowUps()).toEqual([]);
    expect(await entries()).toEqual([]);
    expect(await revision()).toBe(before);
  });

  it("F08-TC02 keeps 500 characters and any real date", async () => {
    await added({ description: "a".repeat(500) });
    for (const dueDate of ["2028-02-29", "0001-01-01", "9999-12-31"]) {
      expect((await added({ dueDate })).dueDate).toBe(dueDate);
    }
    expect((await listFollowUps(member.cookie)).body.items).toHaveLength(4);
  });

  it("F08-TC03 takes only an active member or admin as owner", async () => {
    const refused = [
      (await createTestUser({ role: "viewer" })).user.id,
      (await createTestUser({ state: "deactivated" })).user.id,
      (await createTestUser({ state: "invited" })).user.id,
      "unknown",
    ];
    for (const ownerId of refused) {
      const { status, body } = await addFollowUp(member.cookie, id, input({ ownerId }));
      expect(status).toBe(422);
      expect(body.error.fields).toEqual({ ownerId: "Choose an active member." });
    }
    expect(await storedFollowUps()).toEqual([]);

    const admin = await createTestUser({ role: "admin" });
    expect((await added({ ownerId: admin.user.id })).owner.id).toBe(admin.user.id);
  });

  it("F08-TC04 accepts a past due date and shows it overdue", async () => {
    const followUp = await added({ dueDate: PAST });

    expect(followUp).toMatchObject({ dueDate: PAST, state: "overdue" });
    expect((await listFollowUps(member.cookie)).body.items[0].state).toBe("overdue");
  });

  it("answers 404 before the first resolve and for an unknown incident", async () => {
    const unresolved = (await createTestIncident(member.user)).id;

    for (const incidentId of [unresolved, "unknown"]) {
      const { status, body } = await addFollowUp(member.cookie, incidentId, input());
      expect(status).toBe(404);
      expect(body.error.code).toBe("not_found");
    }
    expect(await storedFollowUps()).toEqual([]);
  });
});

describe("marking a follow-up done", () => {
  it("F08-TC05 records when and by whom, for a member who is not the owner", async () => {
    const followUp = await added();
    const before = Date.now();

    const { status, body } = await done(followUp.id);

    expect(status).toBe(200);
    expect(body.followUp).toEqual({
      ...followUp,
      completedAt: expect.any(String),
      state: "done",
      version: 2,
    });
    const completedAt = Date.parse(body.followUp.completedAt);
    expect(completedAt).toBeGreaterThanOrEqual(before);
    expect(completedAt).toBeLessThanOrEqual(Date.now());
    expect(await storedFollowUps()).toMatchObject([{ completedById: member.user.id, version: 2 }]);
  });

  it("F08-TC06 lets the first of two members win and keeps the first date", async () => {
    const followUp = await added();

    const [first, second] = await queuedOnIncident(id, [
      () => done(followUp.id),
      () => done(followUp.id, 1, owner.cookie),
    ]);

    expect([first!.status, second!.status]).toEqual([200, 409]);
    const current = { value: true, version: 2 };
    expect(second!.body.error).toMatchObject({ code: "conflict", current });
    const stored = await storedFollowUps();
    const before = await revision();

    const again = await done(followUp.id, 2);

    expect(again.status).toBe(409);
    expect(again.body.error.current).toEqual(current);
    expect(await storedFollowUps()).toEqual(stored);
    expect(stored).toMatchObject([{ completedById: member.user.id }]);
    expect(await entries()).toHaveLength(2);
    expect(await revision()).toBe(before);
  });

  it("F08-TC06 refuses anything but done, and a version it has not reached", async () => {
    const followUp = await added();

    for (const body of [
      { done: false, version: 1 },
      { version: 1 },
      { done: "true", version: 1 },
    ]) {
      const result = await patchFollowUp(member.cookie, id, followUp.id, body);
      expect(result.status).toBe(422);
      expect(Object.keys(result.body.error.fields)).toEqual(["done"]);
    }
    expect((await patchFollowUp(member.cookie, id, followUp.id, { done: true })).status).toBe(422);
    const stale = await done(followUp.id, 2);
    expect(stale.status).toBe(409);
    expect(stale.body.error.current).toEqual({ value: false, version: 1 });
    expect(await storedFollowUps()).toMatchObject([{ completedAt: null, version: 1 }]);
  });

  it("answers 404 for an unknown follow-up", async () => {
    expect((await done("unknown")).status).toBe(404);
    expect((await done("bad\0id")).status).toBe(404);
  });
});

describe("the list of all follow-ups", () => {
  it("F08-TC07 shows every incident's, open by due date then done newest first", async () => {
    const reopened = await postmortemIncident(
      { ...member.user, cookie: member.cookie },
      { title: "Search is slow" },
    );
    await reopen(member.cookie, reopened);
    const later = await added({ description: "later", dueDate: FUTURE });
    const doneFirst = await added({ description: "done first", dueDate: PAST });
    const overdue = await added({ description: "overdue", dueDate: PAST }, reopened);
    const doneLast = await added({ description: "done last", dueDate: FUTURE }, reopened);
    await done(doneFirst.id);
    await done(doneLast.id, 1, member.cookie, reopened);

    const { body } = await listFollowUps(member.cookie);

    const first = { id, title: "Checkout is failing", isPractice: false };
    const second = { id: reopened, title: "Search is slow", isPractice: false };
    const person = { id: owner.user.id, name: owner.user.name, active: true };
    expect(body.items).toMatchObject([
      { id: overdue.id, incident: second, owner: person, dueDate: PAST, state: "overdue" },
      { id: later.id, incident: first, owner: person, dueDate: FUTURE, state: "open" },
      { id: doneLast.id, incident: second, dueDate: FUTURE, state: "done" },
      { id: doneFirst.id, incident: first, dueDate: PAST, state: "done" },
    ]);
    // Past due: one still open and one done long after its date.
    expect(body.onTime).toEqual({ onTime: 0, pastDue: 2, percent: 0 });
    const order = async (incidentId: string) =>
      (await readPostmortem(member.cookie, incidentId)).body.followUps.map(
        (followUp: { description: string }) => followUp.description,
      );
    expect(await order(id)).toEqual(["later", "done first"]);
    expect(await order(reopened)).toEqual(["overdue", "done last"]);
  });

  it("F08-TC07 takes the day and the on-time share from the team time zone", async () => {
    const onTime = await added({ dueDate: "2027-06-05" });
    const late = await added({ dueDate: "2027-06-05" });
    // 23:59 on the 5th and 00:00 on the 6th in Asia/Kolkata, both the 5th in UTC.
    const evening = new Date("2027-06-05T18:29:00Z");
    const midnight = new Date("2027-06-05T18:30:00Z");
    await completeFollowUp(member.user, id, onTime.id, { version: 1 }, evening);

    const before = await listAt(evening);
    expect(before.today).toBe("2027-06-05");
    expect(before.items.map((item) => item.state)).toEqual(["open", "done"]);
    expect(before.onTime).toEqual({ onTime: 0, pastDue: 0, percent: null });

    const after = await listAt(midnight);
    expect(after.today).toBe("2027-06-06");
    expect(after.items.map((item) => item.state)).toEqual(["overdue", "done"]);
    expect(after.onTime).toEqual({ onTime: 1, pastDue: 2, percent: 50 });

    await completeFollowUp(member.user, id, late.id, { version: 1 }, midnight);
    expect((await listAt(midnight)).onTime).toEqual({ onTime: 1, pastDue: 2, percent: 50 });
  });

  it("F08-TC07 lists a practice follow-up but leaves it out of the on-time share", async () => {
    const practice = await postmortemIncident(
      { ...member.user, cookie: member.cookie },
      { isPractice: true },
    );
    const real = await added({ dueDate: PAST });
    const drill = await added({ dueDate: PAST }, practice);

    const { body } = await listFollowUps(member.cookie);

    expect(body.items).toMatchObject([
      { id: real.id, incident: { id, isPractice: false }, state: "overdue" },
      { id: drill.id, incident: { id: practice, isPractice: true }, state: "overdue" },
    ]);
    expect(body.onTime).toEqual({ onTime: 0, pastDue: 1, percent: 0 });
  });

  it("F08-TC07 keeps a deactivated owner's name and raises the revision", async () => {
    await added();
    const admin = await createTestUser({ role: "admin" });
    const before = await revision();

    await deactivateUser(admin.user, owner.user.id);

    const person = { id: owner.user.id, name: owner.user.name, active: false };
    expect((await listFollowUps(member.cookie)).body.items[0].owner).toEqual(person);
    expect(await revision()).toBe(before + 1);
    expect((await exportFile(member.cookie, id)).text).toContain(
      `owner ${owner.user.name} (deactivated)`,
    );
  });
});

describe("resolved and reopened incidents", () => {
  it("F08-TC21 accepts both writes in either state, with entries and a new revision", async () => {
    for (const status of ["resolved", "open"]) {
      if (status === "open") await reopen(member.cookie, id);
      expect((await getDb().incident.findUniqueOrThrow({ where: { id } })).status).toBe(status);
      const start = await revision();

      const followUp = await added({ description: `While ${status}` });
      expect(await revision()).toBe(start + 1);
      expect((await done(followUp.id)).status).toBe(200);
      expect(await revision()).toBe(start + 2);
    }

    const description = (status: string) => `While ${status}`;
    const personRef = { id: owner.user.id, name: owner.user.name };
    expect(await entries()).toMatchObject(
      ["resolved", "open"].flatMap((status) => [
        {
          type: "follow_up_added",
          authorId: member.user.id,
          details: { description: description(status), owner: personRef },
        },
        {
          type: "follow_up_done",
          authorId: member.user.id,
          details: { description: description(status) },
        },
      ]),
    );
    await resolve(member.cookie, id);
    const { text } = await exportFile(member.cookie, id);
    expect(text).toContain(`\n  Follow-up added: While open (${owner.user.name})`);
    expect(text).toContain("\n  Follow-up done: While open");
  });
});

describe("deleting", () => {
  it.each([
    ["create", followUpsRoute],
    ["mark done", followUpRoute],
    ["list", listRoute],
  ])("F08-TC25 has no way through the %s route", async (_name, route) => {
    const followUp = await added();

    // What Next.js serves for this route file.
    const { DELETE } = autoImplementMethods(route as never);
    const response = (await DELETE(
      new Request("http://localhost:3000/api/test", { method: "DELETE" }) as never,
      { params: Promise.resolve({ id, followUpId: followUp.id }) } as never,
    )) as Response;

    expect(response.status).toBe(405);
    expect(await storedFollowUps()).toHaveLength(1);
  });
});
