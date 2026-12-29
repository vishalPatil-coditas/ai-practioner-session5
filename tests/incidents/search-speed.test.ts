import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type Prisma, PrismaClient } from "@/generated/prisma/client";
import type { ListFilters } from "@/server/incidents/filters";
import { listIncidents } from "@/server/incidents/queries";
import { resetDb } from "../helpers/db";

const HISTORY = 5000;

let db: PrismaClient<"query">;
const queries: { query: string; params: string }[] = [];

beforeAll(async () => {
  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    log: [{ emit: "event", level: "query" }],
  });
  db.$on("query", ({ query, params }) => queries.push({ query, params }));
  // getDb() keeps its client here, so the service's own SQL is what gets recorded.
  vi.stubGlobal("prisma", db);

  await resetDb();
  const lead = await db.user.create({ data: { email: "lead@example.com", name: "Lead" } });
  // Mostly resolved and mostly minor, as a long history is.
  const incidents = Array.from({ length: HISTORY }, (_, i) => {
    const at = new Date(Date.UTC(2020, 0, 1) + i * 3_600_000);
    const resolved = i % 100 !== 0;
    return {
      title: i % 500 === 1 ? `Payment gateway timeout ${i}` : `Service ${i} is slow`,
      severity: i % 50 === 1 ? "SEV1" : i % 5 === 0 ? "SEV2" : "SEV3",
      status: resolved ? "resolved" : "open",
      isPractice: i % 20 === 3,
      leadId: lead.id,
      declaredAt: at,
      resolvedAt: resolved ? at : null,
    } satisfies Prisma.IncidentCreateManyInput;
  });
  // In batches: Prisma splits a larger insert itself, in a way pg warns about.
  for (let from = 0; from < HISTORY; from += 1000) {
    await db.incident.createMany({ data: incidents.slice(from, from + 1000) });
  }
  await db.$executeRawUnsafe(`VACUUM ANALYZE "Incident"`);
}, 60_000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await db.$disconnect();
});

/** The indexes PostgreSQL picks for a recorded query once reading the whole table is ruled out. */
async function indexesFor({ query, params }: (typeof queries)[number]): Promise<string[]> {
  const plan = await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL enable_seqscan = off");
    return tx.$queryRawUnsafe(`EXPLAIN (FORMAT JSON) ${query}`, ...JSON.parse(params));
  });
  return [...JSON.stringify(plan).matchAll(/"Index Name":"([^"]+)"/g)].map(([, name]) => name);
}

describe("with 5,000 incidents", () => {
  const cases: [string, ListFilters, string][] = [
    ["no filter", {}, "Incident_status_resolvedAt_idx"],
    ["open only", { status: "open" }, "Incident_status_"],
    ["resolved only", { status: "resolved" }, "Incident_status_resolvedAt_idx"],
    ["severity", { severity: "SEV1" }, "Incident_severity_declaredAt_idx"],
    ["practice", { practice: true }, "Incident_status_"],
    ["title search", { q: "gateway" }, "Incident_title_idx"],
  ];

  it.each(cases)("F09-TC13 answers quickly through an index: %s", async (_, filters, index) => {
    queries.length = 0;
    const started = performance.now();
    const { open, resolved } = await listIncidents(filters);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(open.length + resolved.length).toBeGreaterThan(0);

    const lists = queries.filter(({ query }) => query.includes(`FROM "public"."Incident"`));
    const used: string[] = [];
    for (const list of lists) used.push(...(await indexesFor(list)));
    expect(used.join()).toContain(index);
  });
});
