import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { POST as setPasswordRoute } from "@/app/api/auth/set-password/route";
import { createInviteToken } from "@/server/auth/links";
import { getCurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { call } from "../helpers/http";
import { mailTo, waitForMail } from "../helpers/mail";
import { createTestUser, signInCookie, TEST_PASSWORD, uniqueEmail } from "../helpers/users";

const NEW_PASSWORD = "twelve chars";
const HOUR_MS = 60 * 60 * 1000;

const setPassword = (body: object) => call(setPasswordRoute, {}, { method: "POST", body });
const requestReset = (email: string) =>
  call(authPost, { all: ["request-password-reset"] }, { method: "POST", body: { email } });
const sessionUser = (cookie: string) => getCurrentUser(new Headers({ cookie }));
const travel = (ms: number) => vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + ms });

async function invitee() {
  const { user } = await createTestUser({ state: "invited" });
  return { user, token: await createInviteToken(getDb(), user.id) };
}

beforeEach(resetDb);
afterEach(() => vi.useRealTimers());

describe("invite link", () => {
  it("F01-TC03 saves the name and password, then sign-in works", async () => {
    const { user, token } = await invitee();
    travel(71 * HOUR_MS);
    const result = await setPassword({ token, password: NEW_PASSWORD, name: "  Sam Sample " });
    expect(result.status).toBe(200);

    const cookie = await signInCookie(user.email, NEW_PASSWORD);
    expect(await sessionUser(cookie)).toEqual({ ...user, name: "Sam Sample" });
  });

  it.each([
    ["password", { password: "x".repeat(11), name: "Sam" }],
    ["password", { password: "x".repeat(129), name: "Sam" }],
    ["name", { password: NEW_PASSWORD, name: "  " }],
    ["name", { password: NEW_PASSWORD }],
  ])("F01-TC04 refuses a bad %s and keeps the link usable", async (field, input) => {
    const { token } = await invitee();
    const refused = await setPassword({ token, ...input });
    expect(refused.status).toBe(422);
    expect(Object.keys(refused.body.error.fields)).toEqual([field]);

    expect((await setPassword({ token, password: NEW_PASSWORD, name: "Sam" })).status).toBe(200);
  });

  it("F01-TC05 refuses a reused, expired or made-up link", async () => {
    const used = await invitee();
    await setPassword({ token: used.token, password: NEW_PASSWORD, name: "Sam" });
    const expired = await invitee();
    travel(72 * HOUR_MS + 1000);

    for (const token of [used.token, expired.token, "made-up"]) {
      const result = await setPassword({ token, password: "another password", name: "Eve" });
      expect(result.status).toBe(422);
      expect(Object.keys(result.body.error.fields)).toEqual(["token"]);
    }
    await expect(signInCookie(used.user.email, NEW_PASSWORD)).resolves.toBeTruthy();
    expect(await getDb().account.count({ where: { userId: expired.user.id } })).toBe(0);
  });

  it("F01-TC05 lets only one of two simultaneous uses through", async () => {
    const { token } = await invitee();
    const results = await Promise.all(
      ["first password", "second password"].map((password) =>
        setPassword({ token, password, name: "Sam" }),
      ),
    );
    expect(results.map((result) => result.status).sort()).toEqual([200, 422]);
  });
});

describe("password reset", () => {
  it("F01-TC10 answers the same for any address and emails only the active user", async () => {
    const { user: active } = await createTestUser();
    const { user: deactivated } = await createTestUser({ state: "deactivated" });
    const { user: invited } = await createTestUser({ state: "invited" });
    const linksBefore = await getDb().verification.count({ where: { value: invited.id } });
    const unknown = uniqueEmail();

    const results = [];
    for (const email of [active.email, deactivated.email, invited.email, unknown]) {
      await getDb().rateLimit.deleteMany();
      results.push(await requestReset(email));
    }
    for (const result of results) {
      expect(result.status).toBe(200);
      expect(result.body).toEqual(results[0]!.body);
    }

    const mail = await waitForMail(active.email);
    expect(mail.subject).toBe("Reset your password");
    expect(mail.text).toContain("expires in 1 hour");
    for (const email of [deactivated.email, invited.email, unknown]) {
      expect(await mailTo(email)).toEqual([]);
    }
    expect(await getDb().verification.count({ where: { value: invited.id } })).toBe(linksBefore);
    expect(await getDb().verification.count({ where: { value: deactivated.id } })).toBe(0);
  });

  it("F01-TC11 sets the password once and ends every session", async () => {
    const { user, cookie } = await createTestUser();
    const second = await signInCookie(user.email);
    await requestReset(user.email);
    const { token } = await waitForMail(user.email);

    expect((await setPassword({ token, password: NEW_PASSWORD })).status).toBe(200);
    expect(await sessionUser(cookie)).toBeNull();
    expect(await sessionUser(second)).toBeNull();
    await expect(signInCookie(user.email, TEST_PASSWORD)).rejects.toThrow("401");
    expect(await sessionUser(await signInCookie(user.email, NEW_PASSWORD))).toEqual(user);

    const again = await setPassword({ token, password: "a third password" });
    expect(again.status).toBe(422);
    expect(again.body.error.fields).toHaveProperty("token");
  });

  it("F01-TC12 refuses a link just after 1 hour", async () => {
    const { user } = await createTestUser();
    await requestReset(user.email);
    const { token } = await waitForMail(user.email);
    travel(HOUR_MS + 1000);

    const result = await setPassword({ token, password: NEW_PASSWORD });
    expect(result.status).toBe(422);
    expect(result.body.error.fields).toHaveProperty("token");
  });
});

it("F01-TC22 stores salted password hashes and hashed link tokens", async () => {
  const people = [await invitee(), await invitee()];
  for (const { token } of people) {
    expect(await getDb().verification.count({ where: { identifier: { contains: token } } })).toBe(
      0,
    );
    await setPassword({ token, password: NEW_PASSWORD, name: "Sam" });
  }
  const stored = (await getDb().account.findMany()).map((account) => account.password ?? "");
  expect(stored).toHaveLength(2);
  expect(stored[0]).not.toBe(stored[1]);
  for (const hash of stored) {
    expect(hash.length).toBeGreaterThan(64);
    expect(hash).not.toContain(NEW_PASSWORD);
  }
});
