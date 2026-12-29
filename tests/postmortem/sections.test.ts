import { autoImplementMethods } from "next/dist/server/route-modules/app-route/helpers/auto-implement-methods";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { resetDb } from "../helpers/db";
import { incidentData } from "../helpers/incident-api";
import { queuedOnIncident } from "../helpers/incident-lock";
import { createTestIncident } from "../helpers/incidents";
import {
  exportRoute,
  postmortemRoute,
  readPostmortem,
  saveSection,
  sectionsRoute,
  storedSections,
} from "../helpers/postmortem-api";
import { reopen, resolve } from "../helpers/resolve-api";
import { createTestUser } from "../helpers/users";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

let member: TestUser;
let other: TestUser;
let id: string;

beforeEach(async () => {
  await resetDb();
  member = await createTestUser();
  other = await createTestUser({ role: "admin" });
  id = (await createTestIncident(member.user)).id;
  await resolve(member.cookie, id);
});

const data = async () => ({ ...(await incidentData()), sections: await storedSections() });
const read = async () => (await readPostmortem(member.cookie, id)).body;

describe("saving a section", () => {
  it.each(["summary", "rootCause", "wentWell", "toImprove"])(
    "F07-TC17 keeps the text of %s, its version and who wrote it",
    async (field) => {
      const before = await incidentData();

      const { status, body } = await saveSection(other.cookie, id, {
        [field]: "Line one\nLine two ",
        version: 1,
      });

      expect(status).toBe(200);
      expect(body).toEqual({
        body: "Line one\nLine two ",
        version: 2,
        updatedAt: expect.any(String),
        updatedBy: { id: other.user.id, name: other.user.name },
      });
      const after = await read();
      expect(after.sections[field]).toEqual(body);
      expect(after.incident.revision).toBe(before.incidents[0]!.revision + 1);
      expect((await incidentData()).entries).toEqual(before.entries);
      expect((await storedSections()).filter((section) => section.body)).toHaveLength(1);
    },
  );

  it("F07-TC17 saves on a reopened incident, and leaves the same text as it is", async () => {
    await reopen(member.cookie, id);
    expect((await saveSection(member.cookie, id, { summary: "Text", version: 1 })).status).toBe(
      200,
    );
    const before = await data();

    const again = await saveSection(other.cookie, id, { summary: "Text", version: 2 });

    expect(again.body).toMatchObject({ version: 2, updatedBy: { id: member.user.id } });
    expect(await data()).toEqual(before);
  });

  it("F07-TC18 takes a body of 0 to 20,000 characters", async () => {
    const longest = "a".repeat(20_000);

    expect((await saveSection(member.cookie, id, { summary: longest, version: 1 })).status).toBe(
      200,
    );
    expect((await read()).sections.summary.body).toBe(longest);
    expect((await saveSection(member.cookie, id, { summary: "", version: 2 })).status).toBe(200);
    expect((await read()).sections.summary).toMatchObject({ body: "", version: 3 });
  });

  it.each([
    ["20,001 characters", { summary: "a".repeat(20_001), version: 1 }, ["summary"]],
    ["a null body", { summary: null, version: 1 }, ["summary"]],
    ["two sections", { summary: "a", rootCause: "b", version: 1 }, []],
    ["no section", { version: 1 }, []],
    ["an unknown field", { summary: "a", title: "b", version: 1 }, []],
    ["no version", { summary: "a" }, ["version"]],
    ["version zero", { summary: "a", version: 0 }, ["version"]],
  ])("F07-TC18 refuses %s", async (_case, input, fields) => {
    const before = await data();

    const { status, body } = await saveSection(member.cookie, id, input);

    expect(status).toBe(422);
    expect(Object.keys(body.error.fields)).toEqual(fields);
    expect(await data()).toEqual(before);
  });

  it("answers 404 without a postmortem", async () => {
    const open = (await createTestIncident(member.user)).id;

    for (const incidentId of [open, "unknown"]) {
      const { status, body } = await saveSection(member.cookie, incidentId, {
        summary: "a",
        version: 1,
      });
      expect(status).toBe(404);
      expect(body.error.code).toBe("not_found");
    }
  });
});

describe("two saves at once", () => {
  it("F07-TC20 refuses the second save of one section with the newer text", async () => {
    const [first, second] = await queuedOnIncident(id, [
      () => saveSection(member.cookie, id, { summary: "Mine", version: 1 }),
      () => saveSection(other.cookie, id, { summary: "Theirs", version: 1 }),
    ]);

    expect([first!.status, second!.status]).toEqual([200, 409]);
    expect(second!.body.error).toMatchObject({
      code: "conflict",
      current: { value: "Mine", version: 2 },
    });
    expect((await read()).sections.summary).toEqual(first!.body);
  });

  it("F07-TC20 lets saves of two different sections both through", async () => {
    const results = await queuedOnIncident(id, [
      () => saveSection(member.cookie, id, { summary: "One", version: 1 }),
      () => saveSection(other.cookie, id, { rootCause: "Two", version: 1 }),
    ]);

    expect(results.map((result) => result.status)).toEqual([200, 200]);
    const { sections } = await read();
    expect([sections.summary.body, sections.rootCause.body]).toEqual(["One", "Two"]);
  });
});

describe("deleting", () => {
  it.each([
    ["postmortem", postmortemRoute],
    ["sections", sectionsRoute],
    ["export", exportRoute],
  ])("F07-TC29 has no way through the %s route", async (_name, route) => {
    const before = await storedSections();

    // What Next.js serves for this route file.
    const { DELETE } = autoImplementMethods(route as never);
    const response = (await DELETE(
      new Request("http://localhost:3000/api/test", { method: "DELETE" }) as never,
      { params: Promise.resolve({ id }) } as never,
    )) as Response;

    expect(response.status).toBe(405);
    expect(await storedSections()).toEqual(before);
    expect(await getDb().postmortem.count()).toBe(1);
  });
});
