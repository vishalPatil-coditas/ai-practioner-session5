import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import { queueFollowUpReminders } from "@/server/followups/reminders";
import { sendEmails } from "@/server/mail/send";
import { resetDb } from "../helpers/db";
import { addFollowUp, patchFollowUp, postmortemIncident } from "../helpers/follow-up-api";
import { mailTo, waitForMail } from "../helpers/mail";
import { deactivate, deliveries, setStatusEmails } from "../helpers/outbox";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

/** 09:00 in Asia/Kolkata on the days around the due date. */
const morning = (date: string) => new Date(`${date}T03:30:00Z`);
const DUE = "2027-06-10";
const DAY_BEFORE = morning("2027-06-09");
const ON_DUE_DATE = morning(DUE);
const DAY_AFTER = morning("2027-06-11");
const TWO_DAYS_AFTER = morning("2027-06-12");

let member: TestUser;
let owner: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  owner = await createTestUser();
  id = await postmortemIncident(
    { ...member.user, cookie: member.cookie },
    { title: "Checkout is failing" },
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function added(overrides: object = {}, incidentId = id): Promise<string> {
  const { status, body } = await addFollowUp(member.cookie, incidentId, {
    description: "Add an alert on queue depth",
    ownerId: owner.user.id,
    dueDate: DUE,
    ...overrides,
  });
  expect(status).toBe(201);
  return body.followUp.id;
}

const done = (followUpId: string) =>
  patchFollowUp(member.cookie, id, followUpId, { done: true, version: 1 });

/** What one run of the scheduled job does. */
async function jobRun(now: Date) {
  await queueFollowUpReminders(now);
  return sendEmails();
}

async function withMailDown<T>(work: () => Promise<T>): Promise<T> {
  vi.stubEnv("SMTP_PORT", "1");
  const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
  const result = await work();
  vi.unstubAllEnvs();
  warned.mockRestore();
  return result;
}

const keys = async () => (await deliveries()).map((row) => row.dedupeKey);
const none = { sent: 0, failed: 0, cancelled: 0 };
const one = { sent: 1, failed: 0, cancelled: 0 };

describe("follow-up reminders", () => {
  it("F08-TC12 sends one on the due date and one the day after, however often run", async () => {
    const followUpId = await added();

    for (const [now, first] of [
      [DAY_BEFORE, none],
      [ON_DUE_DATE, one],
      [DAY_AFTER, one],
      [TWO_DAYS_AFTER, none],
    ] as const) {
      expect(await jobRun(now)).toEqual(first);
      expect(await jobRun(now)).toEqual(none);
      expect(await jobRun(now)).toEqual(none);
    }

    expect(await keys()).toEqual([
      `followup:${followUpId}:due:${owner.user.id}`,
      `followup:${followUpId}:late:${owner.user.id}`,
    ]);
    expect(await mailTo(owner.user.email)).toHaveLength(2);
    expect(await mailTo(member.user.email)).toEqual([]);
  });

  it("F08-TC12 changes day at midnight in the team time zone", async () => {
    await added();
    const at = async (instant: string) => {
      await queueFollowUpReminders(new Date(instant));
      return (await keys()).map((key) => key.split(":")[2]);
    };

    // 23:59 on the 9th, then 00:00 on the 10th, which UTC still calls the 9th.
    expect(await at("2027-06-09T18:29:59Z")).toEqual([]);
    expect(await at("2027-06-09T18:30:00Z")).toEqual(["due"]);
    expect(await at("2027-06-10T18:29:59Z")).toEqual(["due"]);
    expect(await at("2027-06-10T18:30:00Z")).toEqual(["due", "late"]);
  });

  it("F08-TC12 sends only the second one when the due date was missed", async () => {
    const followUpId = await added();

    expect(await jobRun(DAY_AFTER)).toEqual(one);
    expect(await keys()).toEqual([`followup:${followUpId}:late:${owner.user.id}`]);
  });

  it("F08-TC13 sends nothing for later dates or ones two or more days gone", async () => {
    for (const dueDate of ["2027-06-11", "2027-07-01", "2027-06-08", "2020-01-01"]) {
      await added({ dueDate });
    }

    expect(await jobRun(ON_DUE_DATE)).toEqual(none);
    expect(await deliveries()).toEqual([]);
    expect(await mailTo(owner.user.email)).toEqual([]);
  });

  it("F08-TC13 sends exactly one when two job runs overlap", async () => {
    await added();

    // Both runs read the follow-up and then wait here to store its reminder.
    const running: ReturnType<typeof jobRun>[] = [];
    await getDb().$transaction(async (tx) => {
      await tx.$executeRaw`LOCK TABLE "EmailDelivery" IN EXCLUSIVE MODE`;
      running.push(jobRun(ON_DUE_DATE), jobRun(ON_DUE_DATE));
      await vi.waitFor(
        async () => {
          const [waiting] = await getDb().$queryRaw<{ count: number }[]>`
            SELECT count(*)::int AS count FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`;
          expect(waiting!.count).toBe(2);
        },
        { timeout: 2000 },
      );
    });
    const counts = await Promise.all(running);

    expect(counts.reduce((total, { sent }) => total + sent, 0)).toBe(1);
    expect(await deliveries()).toHaveLength(1);
    expect(await mailTo(owner.user.email)).toHaveLength(1);
  });

  it("F08-TC14 queues nothing for a follow-up already done", async () => {
    await done(await added());

    expect(await jobRun(ON_DUE_DATE)).toEqual(none);
    expect(await jobRun(DAY_AFTER)).toEqual(none);
    expect(await deliveries()).toEqual([]);
  });

  it("F08-TC14 cancels a queued reminder once the follow-up is done", async () => {
    const followUpId = await added();
    const other = await added({ description: "Still to do" });
    const failed = await withMailDown(() => jobRun(ON_DUE_DATE));
    expect(failed).toEqual({ sent: 0, failed: 2, cancelled: 0 });

    expect((await done(followUpId)).status).toBe(200);

    expect(await sendEmails()).toEqual({ sent: 1, failed: 0, cancelled: 1 });
    expect(await sendEmails()).toEqual(none);
    const rows = new Map((await deliveries()).map((row) => [row.dedupeKey.split(":")[1], row]));
    expect(rows.get(followUpId)).toMatchObject({ sentAt: null, cancelledAt: expect.any(Date) });
    expect(rows.get(other)).toMatchObject({ sentAt: expect.any(Date), cancelledAt: null });
    const mails = await mailTo(owner.user.email);
    expect(mails.map((mail) => mail.Subject)).toEqual(["Follow-up due: Still to do"]);
  });

  it("F08-TC15 sends nothing for a practice incident", async () => {
    const practice = await postmortemIncident(
      { ...member.user, cookie: member.cookie },
      { isPractice: true },
    );
    await added({}, practice);

    expect(await jobRun(ON_DUE_DATE)).toEqual(none);
    expect(await jobRun(DAY_AFTER)).toEqual(none);
    expect(await deliveries()).toEqual([]);
    expect(await mailTo(owner.user.email)).toEqual([]);
  });

  it("F08-TC15 queues nothing for a deactivated owner", async () => {
    await added();
    await deactivate(owner.user.id);

    expect(await jobRun(ON_DUE_DATE)).toEqual(none);
    expect(await deliveries()).toEqual([]);
  });

  it("F08-TC15 cancels a queued reminder when the owner is then deactivated", async () => {
    await added();
    await queueFollowUpReminders(ON_DUE_DATE);
    await deactivate(owner.user.id);

    expect(await sendEmails()).toEqual({ sent: 0, failed: 0, cancelled: 1 });
    expect(await deliveries()).toMatchObject([{ sentAt: null, cancelledAt: expect.any(Date) }]);
    expect(await mailTo(owner.user.email)).toEqual([]);
  });

  it("F08-TC16 reminds an owner with status emails off who is now a viewer", async () => {
    await added();
    await setStatusEmails(owner.user.id, false);
    await getDb().user.update({ where: { id: owner.user.id }, data: { role: "viewer" } });

    expect(await jobRun(ON_DUE_DATE)).toEqual(one);
    expect(await mailTo(owner.user.email)).toHaveLength(1);
  });

  it("F08-TC17 keeps the save and delivers one email once mail recovers", async () => {
    await withMailDown(async () => {
      await added();
      expect(await jobRun(ON_DUE_DATE)).toEqual({ sent: 0, failed: 1, cancelled: 0 });
      expect(await jobRun(ON_DUE_DATE)).toEqual({ sent: 0, failed: 1, cancelled: 0 });
    });
    expect(await getDb().followUp.count()).toBe(1);

    expect(await jobRun(ON_DUE_DATE)).toEqual(one);
    expect(await jobRun(ON_DUE_DATE)).toEqual(none);

    const mail = await waitForMail(owner.user.email);
    expect(await mailTo(owner.user.email)).toHaveLength(1);
    expect(mail.subject).toBe("Follow-up due: Add an alert on queue depth");
    expect(mail.text.replaceAll("\r\n", "\n").trimEnd()).toBe(
      [
        "Follow-up: Add an alert on queue depth",
        "",
        `Due date: ${DUE}`,
        "Incident: Checkout is failing",
        "",
        `Open the postmortem: http://localhost:3000/incidents/${id}/postmortem`,
      ].join("\n"),
    );
  });

  it("F08-TC17 emails markup as the text that was typed", async () => {
    const description = '<b>**bold**</b> [x](javascript:alert(1)) & "quotes"';
    await added({ description });

    await jobRun(ON_DUE_DATE);

    const mail = await waitForMail(owner.user.email);
    expect(mail.subject).toBe(`Follow-up due: ${description}`);
    expect(mail.text).toContain(`Follow-up: ${description}`);
  });
});
