import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { createTestIncident } from "../helpers/incidents";
import { resolve } from "../helpers/resolve-api";
import { overdueUpdates, statusPage } from "../helpers/status-api";
import { createTestUser } from "../helpers/users";

beforeEach(resetDb);

describe("what others read after a resolve", () => {
  it("F07-TC02 lists an overdue SEV1 as resolved, with no overdue prompt", async () => {
    const member = await createTestUser();
    const { id } = await createTestIncident(member.user, { severity: "SEV1" });
    await getDb().incident.update({
      where: { id },
      data: { majorSince: new Date(Date.now() - 31 * 60_000) },
    });
    expect((await overdueUpdates(member.cookie)).body.items).toMatchObject([{ incidentId: id }]);

    const { incident } = (await resolve(member.cookie, id)).body;

    expect((await overdueUpdates(member.cookie)).body.items).toEqual([]);
    const page = (await statusPage(member.cookie)).body;
    expect(page.open).toEqual([]);
    expect(page.resolved).toMatchObject([
      { id, status: "resolved", resolvedAt: incident.resolvedAt },
    ]);
  });
});
