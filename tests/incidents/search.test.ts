import { beforeEach, describe, expect, it } from "vitest";
import { GET as listRoute } from "@/app/api/incidents/route";
import type { IncidentSummary } from "@/lib/incidents";
import { parseListFilters } from "@/server/incidents/filters";
import { listIncidents } from "@/server/incidents/queries";
import type { DeclareInput } from "@/server/incidents/schemas";
import { resetDb } from "../helpers/db";
import { createTestIncident, resolveTestIncident } from "../helpers/incidents";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;
type Lists = { open: IncidentSummary[]; resolved: IncidentSummary[] };

let member: TestUser;
let viewer: TestUser;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  viewer = await createTestUser({ role: "viewer" });
});

async function search(query: string | Record<string, string>, cookie = member.cookie) {
  const url = `http://localhost:3000/api/incidents?${new URLSearchParams(query)}`;
  const response = await listRoute(new Request(url, { headers: { cookie } }), {
    params: Promise.resolve({}),
  });
  return { status: response.status, body: await response.json() };
}

/** The titles found, sorted, so the assertions do not depend on the order. */
async function found(query: string | Record<string, string> = "") {
  const { status, body } = await search(query);
  expect(status).toBe(200);
  const { open, resolved } = body as Lists;
  const titles = (list: IncidentSummary[]) => list.map((incident) => incident.title).sort();
  return { open: titles(open), resolved: titles(resolved) };
}

async function add(title: string, input: Partial<DeclareInput> = {}, resolved = false) {
  const { id } = await createTestIncident(member.user, { title, ...input });
  if (resolved) await resolveTestIncident(id);
}

describe("searching and filtering", () => {
  it("F09-TC01 finds part of a title in any letter case, resolved ones included", async () => {
    await add("Checkout latency", {}, true);
    await add("checkout is failing");
    await add("Sign-in is failing");

    for (const q of ["checkout", "CHECKOUT", "eckOUT"]) {
      expect(await found({ q })).toEqual({
        open: ["checkout is failing"],
        resolved: ["Checkout latency"],
      });
    }
    expect(await found({ q: "LATENCY" })).toEqual({ open: [], resolved: ["Checkout latency"] });
    expect(await found({ q: "payments" })).toEqual({ open: [], resolved: [] });
  });

  it("F09-TC02 shows only the chosen severity", async () => {
    for (const severity of ["SEV1", "SEV2", "SEV3"] as const) {
      await add(`Open ${severity}`, { severity });
      await add(`Resolved ${severity}`, { severity }, true);
    }

    for (const severity of ["SEV1", "SEV2", "SEV3"]) {
      expect(await found({ severity })).toEqual({
        open: [`Open ${severity}`],
        resolved: [`Resolved ${severity}`],
      });
    }
  });

  it("F09-TC03 shows practice, real or both, and says which are practice", async () => {
    await add("Real");
    await add("Drill", { isPractice: true });

    expect((await found({ practice: "true" })).open).toEqual(["Drill"]);
    expect((await found({ practice: "false" })).open).toEqual(["Real"]);
    expect((await found()).open).toEqual(["Drill", "Real"]);
    // The screen badges results by this field.
    const { body } = await search({ practice: "true" });
    expect(body.open).toMatchObject([{ isPractice: true }]);
  });

  it("F09-TC04 shows open, resolved or both", async () => {
    await add("Still open");
    await add("Done", {}, true);

    expect(await found({ status: "open" })).toEqual({ open: ["Still open"], resolved: [] });
    expect(await found({ status: "resolved" })).toEqual({ open: [], resolved: ["Done"] });
    expect(await found()).toEqual({ open: ["Still open"], resolved: ["Done"] });
  });

  it("F09-TC05 returns only what matches the search and every filter", async () => {
    const match: Partial<DeclareInput> = { severity: "SEV2" };
    await add("Payments down", match, true);
    await add("Login down", match, true);
    await add("Payments open", match);
    await add("Payments SEV1", { severity: "SEV1" }, true);
    await add("Payments drill", { ...match, isPractice: true }, true);

    const query = { q: "payments", status: "resolved", severity: "SEV2", practice: "false" };
    expect(await found(query)).toEqual({ open: [], resolved: ["Payments down"] });
  });

  it("F09-TC06 matches %, _, backslash and quotes literally", async () => {
    const percent = "Discount shows 100% off";
    const underscore = "worker_queue stalled";
    const backslash = "Disk C:\\temp is full";
    const quotes = `Customer's "cart" is empty`;
    const others = [
      "Discount shows 100 off",
      "workerXqueue stalled",
      "Disk C:temp is full",
      "Customers cart is empty",
    ];
    const all = [percent, underscore, backslash, quotes, ...others];
    for (const title of all) await add(title);

    for (const [q, title] of [
      ["%", percent],
      ["100%", percent],
      ["_", underscore],
      ["r_q", underscore],
      ["\\", backslash],
      ["C:\\t", backslash],
      ["'", quotes],
      ['"cart"', quotes],
    ]) {
      expect((await found({ q })).open, q).toEqual([title]);
      expect((await found({ q: `  ${q}  ` })).open, `spaced ${q}`).toEqual([title]);
    }
    for (const q of ["%%", "__", "\\\\", "\\%", "1%0"]) {
      expect((await found({ q })).open, q).toEqual([]);
    }
    expect((await found({ q: "   " })).open).toEqual([...all].sort());
  });

  it("searches without the characters the database cannot hold", async () => {
    await add("Checkout is failing");
    await add("Sign-in is failing");

    expect((await found("q=Check%00out")).open).toEqual(["Checkout is failing"]);
    expect((await found("q=%00")).open).toHaveLength(2);
    // Half a surrogate pair, encoded.
    expect((await found("q=%ED%A0%80")).open).toEqual([]);
    expect((await search("severity=SEV3%00")).status).toBe(422);
  });

  it("F09-TC08 refuses an invalid value in the API, and the page's parser ignores it", async () => {
    await add("Checkout is failing");

    for (const [query, field] of [
      ["severity=SEV4", "severity"],
      ["status=closed", "status"],
      ["practice=yes", "practice"],
      ["severity=SEV1&severity=SEV3", "severity"],
      [`q=${"x".repeat(151)}`, "q"],
    ]) {
      const { status, body } = await search(query);
      expect(status, query).toBe(422);
      expect(Object.keys(body.error.fields), query).toEqual([field]);
      expect(body.open).toBeUndefined();

      const { filters } = parseListFilters(new URLSearchParams(query));
      expect((await listIncidents(filters)).open, query).toHaveLength(1);
    }
  });

  it("F09-TC12 lets a viewer search and gives a signed-out client nothing", async () => {
    await add("Checkout is failing");

    const allowed = await search({ q: "checkout" }, viewer.cookie);
    expect(allowed.status).toBe(200);
    expect(allowed.body.open).toHaveLength(1);

    for (const query of ["q=checkout", "q=checkout&severity=SEV4"]) {
      const refused = await search(query, "");
      expect(refused.status).toBe(401);
      expect(Object.keys(refused.body)).toEqual(["error"]);
      expect(JSON.stringify(refused.body)).not.toContain("Checkout");
    }
  });
});
