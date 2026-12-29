import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { POST as setPasswordRoute } from "@/app/api/auth/set-password/route";
import { PATCH } from "@/app/api/users/[id]/route";
import { GET, POST } from "@/app/api/users/route";
import { listActiveMembers } from "@/server/auth/users";
import { getDb } from "@/server/db";
import { lockUserAdmin } from "@/server/users/service";
import { resetDb } from "../helpers/db";
import { call } from "../helpers/http";
import { mailTo, waitForMail } from "../helpers/mail";
import { createTestUser, TEST_PASSWORD, uniqueEmail } from "../helpers/users";

const HOUR_MS = 60 * 60 * 1000;

const list = (cookie?: string) => call(GET, {}, { cookie });
const invite = (cookie: string | undefined, body: object) =>
  call(POST, {}, { method: "POST", cookie, body });
const patch = (cookie: string | undefined, id: string, body: object) =>
  call(PATCH, { id }, { method: "PATCH", cookie, body });
const setPassword = (token: string) =>
  call(
    setPasswordRoute,
    {},
    { method: "POST", body: { token, password: TEST_PASSWORD, name: "Sam" } },
  );

let admin: Awaited<ReturnType<typeof createTestUser>>;

beforeEach(async () => {
  await resetDb();
  admin = await createTestUser({ role: "admin" });
});
afterEach(() => vi.unstubAllEnvs());

describe("inviting", () => {
  it.each(["member", "viewer"])("F01-TC01 creates a %s and emails a 72-hour link", async (role) => {
    const email = uniqueEmail();
    const { status, body } = await invite(admin.cookie, { email, role });
    expect(status).toBe(201);
    expect(body).toEqual({
      user: { id: expect.any(String), name: "", email, role, state: "invited" },
      emailSent: true,
    });

    const mail = await waitForMail(email);
    expect(await mailTo(email)).toHaveLength(1);
    expect(mail.subject).toBe("You are invited to Incident Response");
    expect(mail.text).toContain(role);
    expect(mail.token).not.toBe("");
    const link = await getDb().verification.findFirstOrThrow({ where: { value: body.user.id } });
    expect(Math.abs(link.expiresAt.getTime() - Date.now() - 72 * HOUR_MS)).toBeLessThan(10_000);
  });

  it("F01-TC02 refuses a bad address, the admin role and an address in use", async () => {
    const taken = (await createTestUser()).user.email;
    const deactivated = (await createTestUser({ state: "deactivated" })).user.email;
    const fresh = uniqueEmail();
    const before = await getDb().user.count();

    for (const [body, field] of [
      [{ email: "not-an-address", role: "member" }, "email"],
      [{ email: fresh, role: "admin" }, "role"],
      [{ email: taken, role: "member" }, "email"],
      [{ email: ` ${taken.toUpperCase()}`, role: "member" }, "email"],
      [{ email: deactivated, role: "member" }, "email"],
    ] as const) {
      const result = await invite(admin.cookie, body);
      expect(result.status).toBe(422);
      expect(Object.keys(result.body.error.fields)).toEqual([field]);
    }
    expect(await getDb().user.count()).toBe(before);
    for (const email of [fresh, taken, deactivated]) expect(await mailTo(email)).toEqual([]);
  });

  it("F01-TC06 stops the old link when resending", async () => {
    const email = uniqueEmail();
    const { body } = await invite(admin.cookie, { email, role: "member" });
    const old = await waitForMail(email);
    const resent = await patch(admin.cookie, body.user.id, { resendInvite: true });
    expect(resent.status).toBe(200);
    expect(resent.body.emailSent).toBe(true);
    const renewed = await waitForMail(email, 2);

    expect(renewed.token).not.toBe(old.token);
    expect((await setPassword(old.token)).status).toBe(422);
    expect((await setPassword(renewed.token)).status).toBe(200);
    expect((await patch(admin.cookie, body.user.id, { resendInvite: true })).status).toBe(422);
  });

  it("F01-TC07 keeps the account when the email fails, and resending works", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    const email = uniqueEmail();
    vi.stubEnv("SMTP_PORT", "1");
    const { status, body } = await invite(admin.cookie, { email, role: "member" });
    expect(status).toBe(201);
    expect(body).toMatchObject({ emailSent: false, user: { state: "invited" } });

    vi.unstubAllEnvs();
    expect((await patch(admin.cookie, body.user.id, { resendInvite: true })).body.emailSent).toBe(
      true,
    );
    expect((await setPassword((await waitForMail(email)).token)).status).toBe(200);
  });
});

describe("managing users", () => {
  it("lists every state", async () => {
    const people = {
      active: await createTestUser(),
      invited: await createTestUser({ state: "invited" }),
      invite_expired: await createTestUser({ state: "invited" }),
      deactivated: await createTestUser({ state: "deactivated" }),
    };
    await getDb().verification.updateMany({
      where: { value: people.invite_expired.user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const { users } = (await list(admin.cookie)).body;
    for (const [state, { user }] of Object.entries(people)) {
      expect(users).toContainEqual({ ...user, state });
    }
    expect(users).toHaveLength(5);
    expect((await listActiveMembers()).map(({ id }) => id).sort()).toEqual(
      [admin.user.id, people.active.user.id].sort(),
    );
  });

  it("F01-TC13 deactivation ends access at once and keeps the name", async () => {
    const { user, cookie } = await createTestUser({ role: "admin" });
    await call(
      authPost,
      { all: ["request-password-reset"] },
      { method: "POST", body: { email: user.email } },
    );
    const { token } = await waitForMail(user.email);
    expect((await list(cookie)).status).toBe(200);

    const { status, body } = await patch(admin.cookie, user.id, { active: false });
    expect(status).toBe(200);
    expect(body.user).toEqual({ ...user, state: "deactivated" });

    expect((await list(cookie)).status).toBe(401);
    const signIn = await call(
      authPost,
      { all: ["sign-in", "email"] },
      { method: "POST", body: { email: user.email, password: TEST_PASSWORD } },
    );
    expect(signIn.status).toBe(401);
    expect((await setPassword(token)).status).toBe(422);
    expect((await patch(admin.cookie, user.id, { resendInvite: true })).status).toBe(422);
  });

  it("F01-TC13 refuses a session that outlived the deactivation", async () => {
    const { user, cookie } = await createTestUser({ role: "admin" });
    await getDb().user.update({ where: { id: user.id }, data: { banned: true } });
    expect((await list(cookie)).status).toBe(401);
  });

  it("F01-TC14 is for admins only", async () => {
    const target = await createTestUser();
    const member = await createTestUser({ role: "member" });
    const viewer = await createTestUser({ role: "viewer" });
    const before = await getDb().user.findMany({ orderBy: { id: "asc" } });

    for (const [cookie, status] of [
      [member.cookie, 403],
      [viewer.cookie, 403],
      [undefined, 401],
    ] as const) {
      const body = { email: uniqueEmail(), role: "member" };
      expect((await list(cookie)).status).toBe(status);
      expect((await invite(cookie, body)).status).toBe(status);
      expect((await patch(cookie, target.user.id, { role: "admin" })).status).toBe(status);
      expect((await patch(cookie, target.user.id, { active: false })).status).toBe(status);
    }
    expect(await getDb().user.findMany({ orderBy: { id: "asc" } })).toEqual(before);
  });

  it("F01-TC15 refuses changes to yourself, reactivation and unclear changes", async () => {
    const { user } = await createTestUser({ state: "deactivated" });
    const before = await getDb().user.findMany({ orderBy: { id: "asc" } });

    for (const [id, body] of [
      [admin.user.id, { role: "member" }],
      [admin.user.id, { active: false }],
      [user.id, { active: true }],
      [user.id, { role: "member", active: false }],
      [user.id, {}],
    ] as const) {
      expect((await patch(admin.cookie, id, body)).status).toBe(422);
    }
    expect((await patch(admin.cookie, "missing", { role: "member" })).status).toBe(404);
    expect(await getDb().user.findMany({ orderBy: { id: "asc" } })).toEqual(before);
  });

  it("F01-TC16 keeps one active admin when two deactivate each other", async () => {
    const other = await createTestUser({ role: "admin" });
    const waiting = async () => {
      const [row] = await getDb().$queryRaw<{ count: number }[]>`
        SELECT count(*)::int AS count FROM pg_locks l JOIN pg_database d ON d.oid = l.database
        WHERE d.datname = current_database() AND l.locktype = 'advisory' AND NOT l.granted`;
      return row!.count;
    };

    // Hold the lock until both requests have passed their first checks and wait for it, so
    // they truly overlap.
    let requests: ReturnType<typeof patch>[] = [];
    await getDb().$transaction(async (tx) => {
      await lockUserAdmin(tx);
      requests = [
        patch(admin.cookie, other.user.id, { active: false }),
        patch(other.cookie, admin.user.id, { active: false }),
      ];
      await vi.waitFor(async () => expect(await waiting()).toBe(2), { timeout: 3000 });
    });
    const results = await Promise.all(requests);
    expect(results.map((result) => result.status).sort()).toEqual([200, 403]);
    expect(await getDb().user.count({ where: { role: "admin", banned: false } })).toBe(1);
  });
});
