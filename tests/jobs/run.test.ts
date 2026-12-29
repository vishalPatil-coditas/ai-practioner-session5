import { execFile } from "node:child_process";
import { createServer, type AddressInfo, type Socket } from "node:net";
import { promisify } from "node:util";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import { afterTasks, runAfterTasks } from "../helpers/after";
import { resetDb } from "../helpers/db";
import { addFollowUp, postmortemIncident } from "../helpers/follow-up-api";
import { createTestIncident } from "../helpers/incidents";
import { mailTo } from "../helpers/mail";
import { createSubscribers, deliveries, deliveryTo } from "../helpers/outbox";
import { postUpdate } from "../helpers/status-api";

/** Runs `npm run job` as the schedule does, with these settings changed. */
async function runJob(env: Record<string, string> = {}) {
  const options = { env: { ...process.env, ...env } };
  const { code, stdout, stderr } = await promisify(execFile)("npm", ["run", "job"], options).then(
    (output) => ({ code: 0, ...output }),
    (error: { code: number; stdout: string; stderr: string }) => error,
  );
  const lines = `${stdout}\n${stderr}`.split("\n").filter((line) => line.startsWith("{"));
  return { code, output: stdout + stderr, entries: lines.map((line) => JSON.parse(line)) };
}

const summary = (entries: { message: string }[]) =>
  entries.find((entry) => entry.message === "Job run finished");

let users: Awaited<ReturnType<typeof createSubscribers>>;

beforeEach(async () => {
  await resetDb();
  afterTasks.length = 0;
  users = await createSubscribers();
});

/** Posts while nothing listens on the mail port, leaving every email unsent. */
async function postWithMailDown() {
  const { id } = await createTestIncident(users.member.user);
  vi.stubEnv("SMTP_PORT", "1");
  const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
  await postUpdate(users.member.cookie, id, { body: "Database is refusing writes" });
  await runAfterTasks();
  vi.unstubAllEnvs();
  warned.mockRestore();
}

const emails = () => Object.values(users).map(({ user }) => user.email);

describe("npm run job", () => {
  it("F06-TC09 sends what is unsent once, and nothing on the next run", async () => {
    await postWithMailDown();

    const first = await runJob();
    expect(first.code).toBe(0);
    expect(summary(first.entries)).toMatchObject({
      sent: 3,
      failed: 0,
      cancelled: 0,
      oldestUnsentAgeSeconds: 0,
    });
    const second = await runJob();
    expect(second.code).toBe(0);
    expect(summary(second.entries)).toMatchObject({ sent: 0, failed: 0, cancelled: 0 });

    for (const address of emails()) expect(await mailTo(address)).toHaveLength(1);
    for (const row of await deliveries()) expect(row).toMatchObject({ attempts: 2 });
  });

  it("sends what is waiting even when reminders cannot be queued, and reports the failure", async () => {
    await postWithMailDown();
    await getDb().$executeRaw`ALTER TABLE "FollowUp" RENAME TO "FollowUp_away"`;
    try {
      const { code, entries } = await runJob();
      expect(code).toBe(1);
      expect(entries).toContainEqual(
        expect.objectContaining({ level: "error", message: "Reminders not queued" }),
      );
      expect(summary(entries)).toMatchObject({ sent: 3, failed: 0 });
    } finally {
      await getDb().$executeRaw`ALTER TABLE "FollowUp_away" RENAME TO "FollowUp"`;
    }
  });

  it("F06-TC15 logs counts and the oldest age, with no addresses or incident text", async () => {
    await postWithMailDown();
    const [allowed] = emails();
    await getDb().emailDelivery.deleteMany({ where: { userId: users.viewer.user.id } });
    await getDb().emailDelivery.updateMany({
      data: { createdAt: new Date(Date.now() - 3_600_000) },
    });

    const run = await runJob({ SMTP_PORT: "1", EMAIL_ALLOWLIST: allowed! });

    expect(run.code).toBe(0);
    expect(summary(run.entries)).toMatchObject({ sent: 0, failed: 1, cancelled: 1 });
    const { oldestUnsentAgeSeconds } = summary(run.entries) as unknown as {
      oldestUnsentAgeSeconds: number;
    };
    expect(oldestUnsentAgeSeconds).toBeGreaterThanOrEqual(3600);
    expect(oldestUnsentAgeSeconds).toBeLessThan(3700);
    expect((await deliveryTo(users.admin.user.id)).sentAt).toBeNull();
    for (const secret of [...emails(), "Database is refusing writes", "Checkout"]) {
      expect(run.output).not.toContain(secret);
    }
  });

  it("F06-TC09 ends even when a send it gave up on still holds its connection", async () => {
    await postWithMailDown();
    // Answers the greeting, then never finishes its next reply while keeping the socket busy.
    const sockets: Socket[] = [];
    const server = createServer((socket) => {
      sockets.push(socket);
      socket.on("error", () => {});
      socket.write("220 slow\r\n");
      socket.once("data", () => {
        const trickle = setInterval(() => socket.write("250-wait\r\n"), 100);
        socket.on("close", () => clearInterval(trickle));
      });
    });
    await new Promise<void>((resolve) => void server.listen(0, "127.0.0.1", resolve));
    // Shortens only the 30 second send timeout, inside the job's process.
    const shorten = `const real = setTimeout;
      globalThis.setTimeout = (run, ms, ...rest) => real(run, ms === 30000 ? 100 : ms, ...rest);`;
    const args = [
      `--import=data:text/javascript,${encodeURIComponent(shorten)}`,
      "--import=tsx",
      "src/jobs/run.ts",
    ];
    const env = { ...process.env, SMTP_PORT: String((server.address() as AddressInfo).port) };

    try {
      // Rejects if the process has to be killed.
      const { stdout } = await promisify(execFile)(process.execPath, args, {
        env,
        timeout: 15_000,
      });
      expect(stdout).toContain('"message":"Job run finished"');
      expect(stdout).toContain('"failed":3');
    } finally {
      for (const socket of sockets) socket.destroy();
      server.close();
    }
  }, 20_000);

  it("F08-TC12 queues what is due today and sends it in the same run", async () => {
    const { user, cookie } = users.member;
    const id = await postmortemIncident({ ...user, cookie });
    // The job takes today from its own clock, in the team time zone of the tests.
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await addFollowUp(cookie, id, {
      description: "Add an alert",
      ownerId: user.id,
      dueDate: today,
    });

    const first = await runJob();
    const second = await runJob();

    expect(summary(first.entries)).toMatchObject({ sent: 1, failed: 0, cancelled: 0 });
    expect(summary(second.entries)).toMatchObject({ sent: 0, failed: 0, cancelled: 0 });
    expect(await mailTo(user.email)).toHaveLength(1);
    expect(first.output).not.toContain("Add an alert");
  });

  it("F06-TC15 fails when there is no database", async () => {
    for (const DATABASE_URL of ["postgresql://nobody:secret-pw@127.0.0.1:1/none", ""]) {
      const run = await runJob({ DATABASE_URL });
      expect(run.code).not.toBe(0);
      expect(run.entries).toMatchObject([
        { level: "error", message: "Reminders not queued" },
        { level: "error", message: "Job run failed" },
      ]);
      expect(run.output).not.toContain("secret-pw");
    }
  });
});
