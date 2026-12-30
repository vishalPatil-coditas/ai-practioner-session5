import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import type { MailMessage } from "@/server/mail/mailer";
import { oldestUnsentAgeSeconds, queueEmails } from "@/server/mail/outbox";
import { sendEmails } from "@/server/mail/send";
import { afterTasks, runAfterTasks } from "../helpers/after";
import { resetDb } from "../helpers/db";
import { createTestIncident } from "../helpers/incidents";
import { mailTo } from "../helpers/mail";
import {
  createSubscribers,
  deactivate,
  deliveries,
  deliveryTo,
  setStatusEmails,
} from "../helpers/outbox";
import { postUpdate, storedUpdates } from "../helpers/status-api";

/** When set, stands in for sending; otherwise email goes to the mail catcher. */
const fake = vi.hoisted(() => ({
  send: undefined as ((message: MailMessage) => Promise<void>) | undefined,
}));

vi.mock("@/server/mail/mailer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/mail/mailer")>();
  return {
    ...actual,
    getMailer: () => (fake.send ? { send: fake.send } : actual.getMailer()),
  };
});

let users: Awaited<ReturnType<typeof createSubscribers>>;
let id: string;

beforeEach(async () => {
  await resetDb();
  afterTasks.length = 0;
  users = await createSubscribers();
  id = (await createTestIncident(users.member.user, { severity: "SEV2" })).id;
});

afterEach(() => {
  fake.send = undefined;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const post = () => postUpdate(users.member.cookie, id, { body: "Still failing" });

/** Posts while nothing listens on the mail port, so every first send fails. */
async function postWithMailDown() {
  vi.stubEnv("SMTP_PORT", "1");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const posted = await post();
  await runAfterTasks();
  vi.unstubAllEnvs();
  return posted;
}

/** A fake that records each address and holds every send until released. */
function holdSends() {
  const sends: string[] = [];
  const releases: ((error?: Error) => void)[] = [];
  fake.send = ({ to }) => {
    sends.push(to);
    return new Promise((resolve, reject) => {
      releases.push((error) => (error ? reject(error) : resolve()));
    });
  };
  return { sends, releases };
}

const emails = () => Object.values(users).map(({ user }) => user.email);

describe("sending status emails", () => {
  it("F06-TC08 keeps the update when the mail service is down", async () => {
    const posted = await postWithMailDown();

    expect(posted.status).toBe(201);
    expect(await storedUpdates()).toHaveLength(1);
    expect(await getDb().timelineEntry.count({ where: { type: "status_update_posted" } })).toBe(1);
    const rows = await deliveries();
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row).toMatchObject({
        attempts: 1,
        claimedUntil: null,
        sentAt: null,
        cancelledAt: null,
      });
    }
  });

  it("F06-TC06 cancels the email of a user deactivated before the retry", async () => {
    await postWithMailDown();
    await deactivate(users.viewer.user.id);

    expect(await sendEmails()).toEqual({ sent: 2, failed: 0, cancelled: 1 });
    const row = await deliveryTo(users.viewer.user.id);
    expect(row).toMatchObject({ sentAt: null, claimedUntil: null });
    expect(row.cancelledAt).toBeInstanceOf(Date);
    expect(await mailTo(users.viewer.user.email)).toEqual([]);

    // Neither retried nor counted as unsent.
    expect(await sendEmails()).toEqual({ sent: 0, failed: 0, cancelled: 0 });
    expect((await deliveryTo(users.viewer.user.id)).attempts).toBe(row.attempts);
    expect(await oldestUnsentAgeSeconds()).toBe(0);
  });

  it("F06-TC07 cancels the email of a user who turns emails off before the retry", async () => {
    await postWithMailDown();
    await setStatusEmails(users.viewer.user.id, false);

    expect(await sendEmails()).toEqual({ sent: 2, failed: 0, cancelled: 1 });
    expect((await deliveryTo(users.viewer.user.id)).cancelledAt).toBeInstanceOf(Date);
    expect(await mailTo(users.viewer.user.email)).toEqual([]);
  });

  it("F06-TC07 rechecks before the first send too", async () => {
    await post();
    await deactivate(users.viewer.user.id);
    await setStatusEmails(users.admin.user.id, false);
    await runAfterTasks();

    expect((await deliveries()).filter((row) => row.cancelledAt)).toHaveLength(2);
    expect(await mailTo(users.viewer.user.email)).toEqual([]);
    expect(await mailTo(users.admin.user.email)).toEqual([]);
    expect(await mailTo(users.member.user.email)).toHaveLength(1);
  });

  it("F06-TC01 sends a retried email with the title and severity as posted", async () => {
    await postWithMailDown();
    await getDb().incident.update({ where: { id }, data: { severity: "SEV1", title: "Renamed" } });
    await sendEmails();

    const [mail] = await mailTo(users.admin.user.email);
    expect(mail!.Subject).toBe("[SEV2] Checkout is failing: status update");
  });

  it("F06-TC10 retries one failing address once a run without holding up the others", async () => {
    const [bad, ...others] = emails();
    const tried: string[] = [];
    fake.send = async ({ to }) => {
      tried.push(to);
      if (to === bad) throw new Error("550 no such mailbox");
    };
    const warned = vi.spyOn(console, "warn").mockImplementation(() => {});

    await post();
    await runAfterTasks();
    expect(tried.sort()).toEqual(emails().sort());

    for (const run of [2, 3, 4]) {
      tried.length = 0;
      expect(await sendEmails()).toEqual({ sent: 0, failed: 1, cancelled: 0 });
      expect(tried).toEqual([bad]);
      expect(await deliveryTo(users.admin.user.id)).toMatchObject({
        attempts: run,
        claimedUntil: null,
        sentAt: null,
        cancelledAt: null,
      });
    }
    for (const { user } of [users.member, users.viewer]) {
      expect((await deliveryTo(user.id)).sentAt).toBeInstanceOf(Date);
    }
    expect(others).toHaveLength(2);

    const logged = warned.mock.calls.join();
    for (const secret of [bad!, "Still failing", "Checkout", "no such mailbox"]) {
      expect(logged).not.toContain(secret);
    }
  });

  it("F06-TC11 sends each email once when two senders claim the same row at once", async () => {
    await setStatusEmails(users.admin.user.id, false);
    await setStatusEmails(users.viewer.user.id, false);
    await post();
    const [row] = await deliveries();
    const send = vi.fn(async () => {});
    fake.send = send;

    // Both senders are made to wait for the row, so their claims overlap for certain.
    const running: ReturnType<typeof sendEmails>[] = [];
    await getDb().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "EmailDelivery" WHERE id = ${row!.id} FOR UPDATE`;
      running.push(sendEmails([row!.id]), sendEmails());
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
    expect(counts.map(({ sent }) => sent).sort()).toEqual([0, 1]);
    expect(send).toHaveBeenCalledOnce();
    expect(await deliveryTo(users.member.user.id)).toMatchObject({ attempts: 1 });
  });

  it("F06-TC11 leaves a row alone while another sender is sending it", async () => {
    await post();
    const { sends, releases } = holdSends();

    const request = runAfterTasks();
    await vi.waitFor(() => expect(sends).toHaveLength(1));
    const held = (await deliveries()).find((row) => row.claimedUntil)!;
    const claimFor = held.claimedUntil!.getTime() - Date.now();
    expect(claimFor).toBeGreaterThan(110_000);
    expect(claimFor).toBeLessThanOrEqual(120_000);

    const job = sendEmails();
    await vi.waitFor(() => expect(sends).toHaveLength(2));
    releases[0]!();
    await vi.waitFor(() => expect(sends).toHaveLength(3));
    releases[1]!();
    releases[2]!();
    await Promise.all([request, job]);

    expect(sends.sort()).toEqual(emails().sort());
    for (const row of await deliveries()) expect(row).toMatchObject({ attempts: 1 });
  });

  it("F06-TC11 does not resend a row another sender finished after this one listed it", async () => {
    await post();
    const { sends, releases } = holdSends();

    // Lists all three rows, then stops at the first.
    const slow = sendEmails();
    await vi.waitFor(() => expect(sends).toHaveLength(1));
    const fast = sendEmails();
    for (const count of [2, 3]) {
      await vi.waitFor(() => expect(sends).toHaveLength(count));
      releases[count - 1]!();
    }
    expect(await fast).toEqual({ sent: 2, failed: 0, cancelled: 0 });
    releases[0]!();

    expect(await slow).toEqual({ sent: 1, failed: 0, cancelled: 0 });
    expect(sends.sort()).toEqual(emails().sort());
  });

  it("F06-TC11 takes over a claim that has expired, and only that", async () => {
    await post();
    const claim = (userId: string, claimedUntil: Date) =>
      getDb().emailDelivery.updateMany({ where: { userId }, data: { claimedUntil, attempts: 1 } });
    // Left by a sender that stopped 2 minutes ago, and one still at work.
    await claim(users.admin.user.id, new Date(Date.now() - 1));
    await claim(users.viewer.user.id, new Date(Date.now() + 60_000));

    expect(await sendEmails()).toEqual({ sent: 2, failed: 0, cancelled: 0 });
    expect(await deliveryTo(users.admin.user.id)).toMatchObject({
      attempts: 2,
      claimedUntil: null,
    });
    expect((await deliveryTo(users.viewer.user.id)).sentAt).toBeNull();
  });

  it("F06-TC11 lets a sender that lost its claim touch nothing but its own", async () => {
    await setStatusEmails(users.admin.user.id, false);
    await setStatusEmails(users.viewer.user.id, false);
    await post();
    const { sends, releases } = holdSends();
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const slow = sendEmails();
    await vi.waitFor(() => expect(sends).toHaveLength(1));
    await getDb().emailDelivery.updateMany({ data: { claimedUntil: new Date(Date.now() - 1) } });
    const next = sendEmails();
    await vi.waitFor(() => expect(sends).toHaveLength(2));
    const taken = await deliveryTo(users.member.user.id);

    releases[0]!(new Error("Connection lost"));
    await slow;
    expect((await deliveryTo(users.member.user.id)).claimedUntil).toEqual(taken.claimedUntil);

    releases[1]!();
    await next;
    expect((await deliveryTo(users.member.user.id)).sentAt).toBeInstanceOf(Date);
  });

  it("F06-TC10 gives up on a send after 30 seconds and goes on to the next", async () => {
    await post();
    const [slow] = emails();
    const sent: string[] = [];
    fake.send = ({ to }) => {
      if (to === slow) return new Promise(() => {});
      sent.push(to);
      return Promise.resolve();
    };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    // Shortens only the send timeout.
    const realSetTimeout = globalThis.setTimeout;
    const timers = vi
      .spyOn(globalThis, "setTimeout")
      .mockImplementation(((run: () => void, ms?: number) =>
        realSetTimeout(run, ms === 30_000 ? 20 : ms)) as typeof setTimeout);

    expect(await sendEmails()).toEqual({ sent: 2, failed: 1, cancelled: 0 });
    expect(timers.mock.calls.filter(([, ms]) => ms === 30_000)).toHaveLength(3);
    expect(sent).toHaveLength(2);
    expect(await deliveryTo(users.admin.user.id)).toMatchObject({
      claimedUntil: null,
      sentAt: null,
    });
  });

  it("F06-TC13 cancels an email for a practice incident", async () => {
    const practice = await createTestIncident(users.member.user, { isPractice: true });
    await queueEmails(getDb(), [
      {
        kind: "status_update",
        dedupeKey: "status:inserted:1",
        userId: users.member.user.id,
        incidentId: practice.id,
        subject: "Drill",
        body: "Drill",
      },
    ]);

    expect(await sendEmails()).toEqual({ sent: 0, failed: 0, cancelled: 1 });
    expect((await deliveries())[0]!.cancelledAt).toBeInstanceOf(Date);
    expect(await mailTo(users.member.user.email)).toEqual([]);
  });

  it("F06-TC14 cancels an email to an address the allow list leaves out", async () => {
    await post();
    vi.stubEnv("EMAIL_ALLOWLIST", users.member.user.email);
    await runAfterTasks();

    expect((await deliveries()).filter((row) => row.cancelledAt)).toHaveLength(2);
    expect(await mailTo(users.member.user.email)).toHaveLength(1);
    expect(await mailTo(users.admin.user.email)).toEqual([]);
  });
});
