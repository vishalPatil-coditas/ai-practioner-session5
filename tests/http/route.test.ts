import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { PATCH as patchUser } from "@/app/api/users/[id]/route";
import { getDb } from "@/server/db";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { resetDb } from "../helpers/db";
import { call } from "../helpers/http";
import { createTestUser } from "../helpers/users";

const sideEffect = vi.fn();
const memberWrite = apiRoute({ role: "member" }, async () => {
  sideEffect();
  return Response.json({ ok: true });
});
const read = apiRoute({}, async ({ user }) => Response.json({ secret: "data", user }));

beforeEach(async () => {
  sideEffect.mockClear();
  await resetDb();
});

describe("apiRoute", () => {
  it.each([
    ["viewer", 403],
    ["member", 200],
    ["admin", 200],
  ] as const)("F01-TC18 a member write by a %s answers %i", async (role, status) => {
    const { cookie } = await createTestUser({ role });
    const result = await call(memberWrite, {}, { method: "POST", cookie });
    expect(result.status).toBe(status);
    expect(sideEffect).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
    if (status === 403) expect(result.body.error.code).toBe("forbidden");
  });

  it("F01-TC17 applies a role change on the next request", async () => {
    const admin = await createTestUser({ role: "admin" });
    const member = await createTestUser({ role: "member" });
    const write = () => call(memberWrite, {}, { method: "POST", cookie: member.cookie });
    expect((await write()).status).toBe(200);

    const change = await call(
      patchUser,
      { id: member.user.id },
      { method: "PATCH", cookie: admin.cookie, body: { role: "viewer" } },
    );
    expect(change.status).toBe(200);
    expect((await write()).status).toBe(403);
  });

  it("F01-TC20 answers 401 without data for no, forged or expired sessions", async () => {
    const { cookie } = await createTestUser();
    expect((await call(read, {}, { cookie })).status).toBe(200);

    const forged = cookie.replace(/=[^.]+/, "=forged-token");
    const attempts = [await call(read, {}), await call(read, {}, { cookie: forged })];
    await getDb().session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    attempts.push(await call(read, {}, { cookie }));

    for (const { status, body } of attempts) {
      expect(status).toBe(401);
      expect(body).toEqual({ error: { code: "unauthorized", message: expect.any(String) } });
    }
  });

  it.each([null, "https://evil.example.com", "null"])(
    "F01-TC26 refuses a write with Origin %s",
    async (origin) => {
      const { cookie } = await createTestUser();
      const result = await call(memberWrite, {}, { method: "POST", cookie, origin });
      expect(result.status).toBe(403);
      expect(sideEffect).not.toHaveBeenCalled();
    },
  );

  it("F01-TC26 allows a read without Origin", async () => {
    const { cookie } = await createTestUser();
    expect((await call(read, {}, { cookie, origin: null })).status).toBe(200);
  });

  it("hides unexpected errors behind a request ID and logs no message", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { cookie } = await createTestUser();
    const broken = apiRoute({}, async () => {
      throw new Error("incident text");
    });
    const { status, body, response } = await call(broken, {}, { cookie });

    expect(status).toBe(500);
    expect(body.error.code).toBe("internal");
    expect(body.error.message).toContain(response.headers.get("x-request-id"));
    expect(JSON.stringify([body, logged.mock.calls])).not.toContain("incident text");
    logged.mockRestore();
  });

  it("answers 422 with one message per field, and for a body that is not JSON", async () => {
    const { cookie } = await createTestUser();
    const route = apiRoute({}, async ({ request }) =>
      Response.json(await parseBody(request, z.object({ title: z.string() }))),
    );
    const invalid = await call(route, {}, { method: "POST", cookie, body: { title: 1 } });
    expect(invalid.status).toBe(422);
    expect(Object.keys(invalid.body.error.fields)).toEqual(["title"]);
    expect((await call(route, {}, { method: "POST", cookie })).status).toBe(422);
  });
});
