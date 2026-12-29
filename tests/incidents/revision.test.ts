import { beforeEach, describe, expect, it } from "vitest";
import { GET as incidentRevision } from "@/app/api/incidents/[id]/revision/route";
import { GET as listRevision } from "@/app/api/incidents/revision/route";
import { getDb } from "@/server/db";
import { deactivateUser } from "@/server/users/service";
import { resetDb } from "../helpers/db";
import { call } from "../helpers/http";
import { patch } from "../helpers/incident-api";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let id: string;

const incidentToken = (cookie: string | undefined, incidentId: string) =>
  call(incidentRevision, { id: incidentId }, { cookie });
const listToken = (cookie?: string) => call(listRevision, {}, { cookie });

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  id = (await createTestIncident(member.user)).id;
});

describe("revision routes", () => {
  it("F03-TC01 gives a token that rises with a change, uncached, and 404 for no incident", async () => {
    const before = await incidentToken(member.cookie, id);
    expect(before.status).toBe(200);
    expect(before.body).toEqual({ token: "1" });
    expect(before.response.headers.get("cache-control")).toBe("private, no-store");

    await patch(member.cookie, id, { severity: "SEV1", version: 1 });
    expect((await incidentToken(member.cookie, id)).body).toEqual({ token: "2" });

    const unknown = await incidentToken(member.cookie, "unknown");
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("not_found");
  });

  it("F03-TC02 gives a list token that differs after a declare and after a change", async () => {
    const first = await listToken(member.cookie);
    expect(first.body).toEqual({ token: "1.1" });
    expect(first.response.headers.get("cache-control")).toBe("private, no-store");

    await createTestIncident(member.user);
    expect((await listToken(member.cookie)).body).toEqual({ token: "2.2" });

    await patch(member.cookie, id, { severity: "SEV1", version: 1 });
    expect((await listToken(member.cookie)).body).toEqual({ token: "2.3" });
  });

  it("F03-TC02 gives a token while there are no incidents", async () => {
    await resetDb();
    const reader = await createTestUser();
    expect((await listToken(reader.cookie)).body).toEqual({ token: "0.0" });
  });

  it("F03-TC01 raises the tokens a deactivation changes the pages of", async () => {
    const admin = await createTestUser({ role: "admin" });
    const leaving = await createTestUser();
    const resolvedHeld = (await createTestIncident(member.user, { leadId: leaving.user.id })).id;
    const resolvedOther = (await createTestIncident(member.user)).id;
    await resolveTestIncident(resolvedHeld);
    await resolveTestIncident(resolvedOther);
    // Holds only an action here.
    const resolvedAction = (await createTestIncident(member.user)).id;
    await getDb().action.create({
      data: {
        incidentId: resolvedAction,
        description: "Roll back",
        ownerId: leaving.user.id,
        createdById: member.user.id,
      },
    });
    await resolveTestIncident(resolvedAction);
    const tokens = async () => {
      const read = async (incident: string) =>
        (await incidentToken(member.cookie, incident)).body.token;
      return {
        open: await read(id),
        resolvedHeld: await read(resolvedHeld),
        resolvedOther: await read(resolvedOther),
        resolvedAction: await read(resolvedAction),
      };
    };
    expect(await tokens()).toEqual({
      open: "1",
      resolvedHeld: "1",
      resolvedOther: "1",
      resolvedAction: "1",
    });

    await deactivateUser(admin.user, leaving.user.id);

    expect(await tokens()).toEqual({
      open: "2",
      resolvedHeld: "2",
      resolvedOther: "1",
      resolvedAction: "2",
    });
    expect((await listToken(member.cookie)).body).toEqual({ token: "4.7" });
  });

  it("F03-TC03 needs a session, and a viewer's is enough", async () => {
    for (const result of [await incidentToken(undefined, id), await listToken()]) {
      expect(result.status).toBe(401);
      expect(Object.keys(result.body)).toEqual(["error"]);
    }

    const viewer = await createTestUser({ role: "viewer" });
    expect((await incidentToken(viewer.cookie, id)).status).toBe(200);
    expect((await listToken(viewer.cookie)).status).toBe(200);
  });
});
