import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { queueStatusEmails } from "@/server/mail/status-email";
import { sendEmails } from "@/server/mail/send";
import { afterTasks, runAfterTasks } from "../helpers/after";
import { resetDb } from "../helpers/db";
import { createTestIncident } from "../helpers/incidents";
import { mailTo, waitForMail } from "../helpers/mail";
import { createSubscribers, deliveries, setStatusEmails } from "../helpers/outbox";
import { postUpdate, storedUpdates } from "../helpers/status-api";
import { createTestUser } from "../helpers/users";

let users: Awaited<ReturnType<typeof createSubscribers>>;

beforeEach(async () => {
  await resetDb();
  afterTasks.length = 0;
  users = await createSubscribers();
});

const declare = async (input: Parameters<typeof createTestIncident>[1] = {}) =>
  (await createTestIncident(users.member.user, input)).id;

describe("queueing status emails", () => {
  it("F06-TC02 emails every subscriber once, the author included, after answering", async () => {
    const second = await createTestUser();
    const id = await declare({ severity: "SEV1" });
    const posted = await postUpdate(users.member.cookie, id, { body: "Rolled back" });
    expect(posted.status).toBe(201);
    const updateId = posted.body.update.id;
    const everyone = [...Object.values(users), second].map(({ user }) => user);

    // Stored with the update, and not yet sent when the response goes out.
    const queued = await deliveries();
    expect(queued.map((email) => email.dedupeKey).sort()).toEqual(
      everyone.map((user) => `status:${updateId}:${user.id}`).sort(),
    );
    expect(queued.map((email) => [email.kind, email.attempts, email.sentAt])).toEqual(
      everyone.map(() => ["status_update", 0, null]),
    );

    await runAfterTasks();
    for (const email of await deliveries()) {
      expect(email).toMatchObject({ attempts: 1, claimedUntil: null, cancelledAt: null });
      expect(email.sentAt).toBeInstanceOf(Date);
    }
    for (const user of everyone) {
      const mail = await waitForMail(user.email);
      expect(mail.subject).toBe("[SEV1] Checkout is failing: status update");
      expect(mail.text).toContain("Rolled back");
      expect(mail.text).toContain(`http://localhost:3000/incidents/${id}`);
      expect(mail.text).toContain("http://localhost:3000/account");
      expect(await mailTo(user.email)).toHaveLength(1);
    }
  });

  it("F06-TC02 adds no second email for the same update and user", async () => {
    const id = await declare();
    const posted = await postUpdate(users.member.cookie, id, { body: "Once" });
    const before = await deliveries();

    const incident = await getDb().incident.findUniqueOrThrow({ where: { id } });
    const added = await getDb().$transaction((tx) =>
      queueStatusEmails(tx, incident, { id: posted.body.update.id, body: "Again" }),
    );
    expect(added).toEqual([]);
    expect(await deliveries()).toEqual(before);
  });

  it("F06-TC02 stores the update and its emails together or not at all", async () => {
    const id = await declare();
    await getDb().$executeRawUnsafe(
      `ALTER TABLE "EmailDelivery" ADD CONSTRAINT refuse_all CHECK (false) NOT VALID`,
    );
    try {
      expect((await postUpdate(users.member.cookie, id, { body: "Lost" })).status).toBe(500);
    } finally {
      await getDb().$executeRawUnsafe(`ALTER TABLE "EmailDelivery" DROP CONSTRAINT refuse_all`);
    }
    expect(await storedUpdates()).toEqual([]);
    expect(await getDb().timelineEntry.count({ where: { type: "status_update_posted" } })).toBe(0);
  });

  it("F06-TC03 leaves out opted-out, deactivated and not-yet-accepted users", async () => {
    const optedOut = await createTestUser({ role: "viewer" });
    await setStatusEmails(optedOut.user.id, false);
    const gone = await createTestUser({ state: "deactivated" });
    const invited = await createTestUser({ state: "invited" });
    const id = await declare();

    expect((await postUpdate(users.member.cookie, id, { body: "Update" })).status).toBe(201);
    await runAfterTasks();

    const recipients = (await deliveries()).map((email) => email.userId).sort();
    expect(recipients).toEqual(
      Object.values(users)
        .map(({ user }) => user.id)
        .sort(),
    );
    for (const { user } of [optedOut, gone, invited]) {
      expect(await mailTo(user.email)).toEqual([]);
    }

    // Turning emails on later sends nothing older.
    await setStatusEmails(optedOut.user.id, true);
    expect(await sendEmails()).toEqual({ sent: 0, failed: 0, cancelled: 0 });
    expect(await mailTo(optedOut.user.email)).toEqual([]);
  });

  it("F06-TC03 posts the update when nobody is subscribed", async () => {
    for (const { user } of Object.values(users)) await setStatusEmails(user.id, false);
    const id = await declare();

    expect((await postUpdate(users.member.cookie, id, { body: "Anyone?" })).status).toBe(201);
    await runAfterTasks();
    expect(await storedUpdates()).toHaveLength(1);
    expect(await deliveries()).toEqual([]);
  });

  it("F06-TC12 sends nothing for a practice incident", async () => {
    const id = await declare({ isPractice: true });

    expect((await postUpdate(users.member.cookie, id, { body: "Drill" })).status).toBe(201);
    await runAfterTasks();
    expect(await deliveries()).toEqual([]);
    for (const { user } of Object.values(users)) expect(await mailTo(user.email)).toEqual([]);
  });
});
