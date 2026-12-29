import { beforeEach, describe, expect, it } from "vitest";
import { resetDb } from "../helpers/db";
import { patch } from "../helpers/incident-api";
import { createTestIncident } from "../helpers/incidents";
import { addAttempt } from "../helpers/picture-api";
import { exportFile, readPostmortem, saveSection } from "../helpers/postmortem-api";
import { resolve } from "../helpers/resolve-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
});

async function resolved(input: Parameters<typeof createTestIncident>[1]) {
  const incident = await createTestIncident(member.user, input);
  await resolve(member.cookie, incident.id);
  return incident;
}

describe("the export route", () => {
  it("F07-TC25 sends a Markdown attachment with what the read returns", async () => {
    const title = 'Déjà vu: "Zürich"\r\nfilename=x <b>';
    const { id, declaredAt } = await createTestIncident(member.user, { title });
    await patch(member.cookie, id, { impact: "Payments fail", version: 1 });
    await addAttempt(member.cookie, id, { description: "Restart", outcome: "worked" });
    await resolve(member.cookie, id);
    await saveSection(member.cookie, id, { rootCause: "A bad release", version: 1 });

    const { status, headers, text } = await exportFile(member.cookie, id);

    expect(status).toBe(200);
    expect(headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    const day = new Date(declaredAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    expect(headers.get("content-disposition")).toBe(
      `attachment; filename="postmortem-${day}-deja-vu-zurich-filename-x-b.md"`,
    );
    expect(text.split("\n")[0]).toBe('# Déjà vu: "Zürich" filename=x &lt;b&gt;');

    const read = (await readPostmortem(member.cookie, id)).body;
    expect(text).toContain(`## Root cause\n\n${read.sections.rootCause.body}\n`);
    expect(text).toContain(`## Impact\n\n${read.incident.impact}\n`);
    expect(text).toContain(`| Lead | ${read.incident.lead.name} |`);
    expect(text).toContain(`## Summary\n\nNot written yet.`);
    expect(text).toContain("Worked · added ");
    expect(text).toContain("\n  Restart");
    for (const event of ["Incident declared as SEV3", "Impact changed", "Incident resolved"]) {
      expect(text).toContain(`\n  ${event}`);
    }
    expect(text).toContain("Time zone | Asia/Kolkata");
  });

  it("F07-TC26 marks only the practice incident", async () => {
    const practice = await resolved({ title: "Drill", isPractice: true });
    const real = await resolved({ title: "Outage" });

    expect((await exportFile(member.cookie, practice.id)).text).toMatch(/^# \[PRACTICE\] Drill\n/);
    const { text } = await exportFile(member.cookie, real.id);
    expect(text).toMatch(/^# Outage\n/);
    expect(text).not.toContain("PRACTICE");
  });

  it("F07-TC26 does not let a title pass itself off as practice", async () => {
    const { id } = await resolved({ title: "[PRACTICE] Outage" });

    expect((await exportFile(member.cookie, id)).text).toMatch(/^# \\\[PRACTICE\\\] Outage\n/);
  });
});
