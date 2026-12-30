import { beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/auth/[...all]/route";
import { getCurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { call } from "../helpers/http";
import { createTestUser } from "../helpers/users";

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(resetDb);

describe("7-day session, extended while in use", () => {
  it("is renewed in the database and the cookie by the browser's own call only", async () => {
    const { user, cookie } = await createTestUser();
    const expiry = async () => (await getDb().session.findFirstOrThrow()).expiresAt.getTime();
    expect(Math.abs((await expiry()) - Date.now() - 7 * DAY_MS)).toBeLessThan(10_000);

    // As if the user signed in five days ago.
    const old = new Date(Date.now() + 2 * DAY_MS);
    await getDb().session.updateMany({ data: { expiresAt: old } });

    // A page cannot renew the cookie, so it must leave the row for the call that can.
    expect(await getCurrentUser(new Headers({ cookie }))).toEqual(user);
    expect(await expiry()).toBe(old.getTime());

    const { response } = await call(GET, { all: ["get-session"] }, { cookie });
    expect(await expiry()).toBeGreaterThan(Date.now() + 6 * DAY_MS);
    expect(response.headers.getSetCookie().join()).toContain(`Max-Age=${(7 * DAY_MS) / 1000}`);
  });
});
