import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/auth/[...all]/route";
import { POST as setPasswordRoute } from "@/app/api/auth/set-password/route";
import { createInviteToken } from "@/server/auth/links";
import { getDb } from "@/server/db";
import { MAX_BODY_BYTES } from "@/server/http/validate";
import { resetDb } from "../helpers/db";
import { call } from "../helpers/http";
import { waitingOnLocks } from "../helpers/incident-lock";
import { cookieFrom, createTestUser, TEST_PASSWORD, uniqueEmail } from "../helpers/users";

const signIn = (email: string, password: string, address = "203.0.113.1") =>
  call(POST, { all: ["sign-in", "email"] }, { method: "POST", body: { email, password }, address });

const wrong = (email: string, address?: string) => signIn(email, "wrong password", address);

beforeEach(resetDb);
afterEach(() => vi.useRealTimers());

describe("sign-in", () => {
  it("signs in with a session cookie, ignoring case and spaces in the address", async () => {
    const { user } = await createTestUser({ role: "viewer" });
    const result = await signIn(` ${user.email.toUpperCase()} `, TEST_PASSWORD);
    expect(result.status).toBe(200);
    expect(result.body.user).toMatchObject({ id: user.id, role: "viewer" });

    const cookie = cookieFrom(result.response);
    const session = await call(GET, { all: ["get-session"] }, { cookie });
    expect(session.body.user.id).toBe(user.id);

    const signOut = await call(POST, { all: ["sign-out"] }, { method: "POST", cookie });
    expect(signOut.status).toBe(200);
    expect((await call(GET, { all: ["get-session"] }, { cookie })).body).toBeNull();
  });

  it("F01-TC09 gives every failure the same answer and no session", async () => {
    const active = await createTestUser();
    const sessionsBefore = await getDb().session.count();
    const deactivated = await createTestUser({ state: "deactivated" });
    const invited = await createTestUser({ state: "invited" });

    const results = [
      await wrong(active.user.email, "203.0.113.1"),
      await signIn(uniqueEmail(), TEST_PASSWORD, "203.0.113.2"),
      await signIn(deactivated.user.email, TEST_PASSWORD, "203.0.113.3"),
      await signIn(invited.user.email, TEST_PASSWORD, "203.0.113.4"),
    ];
    for (const { status, body, response } of results) {
      expect(status).toBe(401);
      expect(body).toEqual({
        error: { code: "unauthorized", message: "Email or password is incorrect." },
      });
      expect(response.headers.getSetCookie()).toEqual([]);
    }
    expect(await getDb().session.count()).toBe(sessionsBefore);
  });
});

describe("request body limit", () => {
  it("refuses an oversized body before signing anyone in", async () => {
    const { user } = await createTestUser();
    const sessions = await getDb().session.count();
    const result = await call(
      POST,
      { all: ["sign-in", "email"] },
      {
        method: "POST",
        body: { email: user.email, password: TEST_PASSWORD, padding: "x".repeat(MAX_BODY_BYTES) },
      },
    );
    expect(result.status).toBe(422);
    expect(await getDb().session.count()).toBe(sessions);
  });
});

/** F01 AC6: a reset ends the sessions of whoever knew the old password. */
describe("sign-in with the old password while a reset is under way", () => {
  const NEW_PASSWORD = "a brand new password";

  async function userWithResetLink() {
    const { user } = await createTestUser();
    const token = await createInviteToken(getDb(), user.id);
    const reset = () =>
      call(setPasswordRoute, {}, { method: "POST", body: { token, password: NEW_PASSWORD } });
    return { user, reset };
  }

  const lockWaiter = () =>
    vi.waitFor(async () => expect(await waitingOnLocks()).toBe(1), { timeout: 5000 });

  it("refuses it when the reset finishes before its session is made", async () => {
    const { user, reset } = await userWithResetLink();
    let signingIn!: ReturnType<typeof signIn>;
    // The user row is held, so the sign-in has checked the password and cannot add the session.
    await getDb().$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${user.id} FOR UPDATE`;
        signingIn = signIn(user.email, TEST_PASSWORD);
        await lockWaiter();
        expect((await reset()).status).toBe(200);
      },
      { timeout: 15_000 },
    );

    const result = await signingIn;
    expect(result.status).toBe(401);
    expect(result.response.headers.getSetCookie()).toEqual([]);
    expect(await getDb().session.count({ where: { userId: user.id } })).toBe(0);
  });

  it("ends its session when it is made while the reset is not yet saved", async () => {
    const { user, reset } = await userWithResetLink();
    let resetting!: ReturnType<typeof reset>;
    let cookie = "";
    // The account row is held, so the reset has ended the sessions and cannot save the hash.
    await getDb().$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM "Account" WHERE "userId" = ${user.id} FOR UPDATE`;
        resetting = reset();
        await lockWaiter();
        const result = await signIn(user.email, TEST_PASSWORD);
        expect(result.status).toBe(200);
        cookie = cookieFrom(result.response);
      },
      { timeout: 15_000 },
    );

    expect((await resetting).status).toBe(200);
    expect((await call(GET, { all: ["get-session"] }, { cookie })).body).toBeNull();
  });
});

describe("failed sign-in limit", () => {
  it("F01-TC24 refuses the 6th attempt until the window ends, for that address only", async () => {
    const { user } = await createTestUser();
    for (let i = 0; i < 5; i++) expect((await wrong(user.email)).status).toBe(401);

    const limited = await signIn(user.email, TEST_PASSWORD);
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe("rate_limited");
    expect((await signIn(user.email, TEST_PASSWORD, "203.0.113.2")).status).toBe(200);

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 61_000 });
    expect((await signIn(user.email, TEST_PASSWORD)).status).toBe(200);
  });

  it("F01-TC25 does not count successful sign-ins", async () => {
    const { user } = await createTestUser();
    for (let i = 0; i < 10; i++) {
      expect((await signIn(user.email, TEST_PASSWORD)).status).toBe(200);
    }
  });

  it("F01-TC25 lets at most 5 parallel guesses reach the password check", async () => {
    const { user } = await createTestUser();
    const results = await Promise.all(Array.from({ length: 20 }, () => wrong(user.email)));
    const statuses = results.map((result) => result.status);
    expect(statuses.filter((status) => status === 401)).toHaveLength(5);
    expect(statuses.filter((status) => status === 429)).toHaveLength(15);
  });

  it("F01-TC25 is not reset by a spoofed first X-Forwarded-For entry", async () => {
    const { user } = await createTestUser();
    for (let i = 0; i < 5; i++) await wrong(user.email, `198.51.100.${i}, 203.0.113.1`);
    expect((await wrong(user.email, "198.51.100.99, 203.0.113.1")).status).toBe(429);
  });
});

describe("F01-TC27 closed endpoints", () => {
  it.each([
    "sign-up/email",
    "update-user",
    "delete-user",
    "change-password",
    "change-email",
    "reset-password",
    "admin/create-user",
    "admin/set-role",
    "admin/ban-user",
    "admin/unban-user",
    "admin/remove-user",
    "admin/set-user-password",
    "admin/impersonate-user",
  ])("%s answers 404 to an admin and changes nothing", async (path) => {
    const admin = await createTestUser({ role: "admin" });
    const { user } = await createTestUser();
    const before = await getDb().user.findMany({ orderBy: { id: "asc" } });

    const result = await call(
      POST,
      { all: path.split("/") },
      {
        method: "POST",
        cookie: admin.cookie,
        body: { userId: user.id, role: "admin", email: uniqueEmail(), password: TEST_PASSWORD },
      },
    );
    expect(result.status).toBe(404);
    expect(await getDb().user.findMany({ orderBy: { id: "asc" } })).toEqual(before);
  });

  it("answers 404 to other reads", async () => {
    const { cookie } = await createTestUser({ role: "admin" });
    expect((await call(GET, { all: ["admin", "list-users"] }, { cookie })).status).toBe(404);
  });
});
