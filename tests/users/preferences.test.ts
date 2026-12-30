import { beforeEach, describe, expect, it } from "vitest";
import { GET as getRoute, PATCH as patchRoute } from "@/app/api/me/preferences/route";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { call } from "../helpers/http";
import { createTestUser } from "../helpers/users";

const read = (cookie?: string) => call(getRoute, {}, { cookie });
const save = (cookie: string | undefined, body: unknown, origin?: string | null) =>
  call(patchRoute, {}, { method: "PATCH", cookie, body, origin });

const settings = async () =>
  Object.fromEntries(
    (await getDb().user.findMany()).map((user) => [user.id, user.statusEmails] as const),
  );

beforeEach(resetDb);

describe("F06-TC04 preferences", () => {
  it("is on for a new user, and a member or viewer changes their own", async () => {
    const bystander = await createTestUser({ role: "admin" });
    for (const role of ["member", "viewer"] as const) {
      const { user, cookie } = await createTestUser({ role });
      expect((await read(cookie)).body).toEqual({ statusEmails: true });

      for (const statusEmails of [false, true, false]) {
        const saved = await save(cookie, { statusEmails });
        expect([saved.status, saved.body]).toEqual([200, { statusEmails }]);
        expect((await read(cookie)).body).toEqual({ statusEmails });
        expect((await settings())[user.id]).toBe(statusEmails);
      }
      expect((await settings())[bystander.user.id]).toBe(true);
    }
  });

  it("refuses anything but true or false", async () => {
    const { cookie } = await createTestUser();
    const before = await settings();

    for (const body of [{ statusEmails: "false" }, { statusEmails: 0 }, {}]) {
      const { status, body: answer } = await save(cookie, body);
      expect(status).toBe(422);
      expect(Object.keys(answer.error.fields)).toEqual(["statusEmails"]);
    }
    expect(await settings()).toEqual(before);
  });

  it("takes the user from the session only", async () => {
    const me = await createTestUser();
    const other = await createTestUser();

    await save(me.cookie, { statusEmails: false, userId: other.user.id, id: other.user.id });
    expect(await settings()).toEqual({ [me.user.id]: false, [other.user.id]: true });
  });

  it("refuses no session, a deactivated user and another origin", async () => {
    const me = await createTestUser();
    const body = { statusEmails: false };
    expect((await read()).status).toBe(401);
    expect((await save(undefined, body)).status).toBe(401);
    for (const origin of ["https://evil.example", null]) {
      expect((await save(me.cookie, body, origin)).status).toBe(403);
    }
    await getDb().user.update({ where: { id: me.user.id }, data: { banned: true } });
    expect((await save(me.cookie, body)).status).toBe(401);
    expect(await settings()).toEqual({ [me.user.id]: true });
  });
});
