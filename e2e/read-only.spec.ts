import { readdirSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import { addFollowUp } from "@/server/followups/service";
import { addAction, changeActionStatus } from "@/server/incidents/actions";
import { addAttempt } from "@/server/incidents/attempts";
import { addNote } from "@/server/incidents/notes";
import { changeImpact } from "@/server/incidents/picture";
import { resolveIncident } from "@/server/incidents/resolve";
import { postStatusUpdate } from "@/server/status/post-update";
import { createNamedUser, createTestIncident } from "./helpers/incidents";
import { newPerson, signIn, uniqueEmail } from "./helpers/users";

type Method = "get" | "post" | "patch";
/** The route as its folder names it, the address to call, and a body that would be accepted. */
type Call = [method: Method, route: string, path: string, data?: object];

/** Every `method route` of the API that needs a session, read from the route files. */
function apiRoutes(): string[] {
  return readdirSync("src/app/api", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith("route.ts") && !/^(auth|health)\//.test(file))
    .flatMap((file) => {
      const source = readFileSync(`src/app/api/${file}`, "utf8");
      const route = `/api/${file.slice(0, -"/route.ts".length)}`;
      const methods = source.matchAll(/^export (?:const|async function|function) ([A-Z]+)\b/gm);
      return [...methods].map(([, method]) => `${method!.toLowerCase()} ${route}`);
    })
    .sort();
}

/** Every page that needs a session, read from the page files. */
const appPages = () =>
  readdirSync("src/app/(app)", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith("page.tsx"))
    .map((file) => `/${file.slice(0, -"/page.tsx".length)}`)
    .sort();

/** An open and a resolved incident with one of everything, all naming `tag`. */
async function record(tag: string) {
  const member = await createNamedUser("Mia");
  const open = await createTestIncident(member, { title: `Open ${tag}` });
  await changeImpact(member, open.id, { impact: `Impact ${tag}`, version: 1 });
  const attempt = await addAttempt(member, open.id, {
    description: `Tried ${tag}`,
    outcome: "unknown",
  });
  const action = await addAction(member, open.id, {
    description: `Doing ${tag}`,
    ownerId: member.id,
  });
  const finished = await addAction(member, open.id, {
    description: `Done ${tag}`,
    ownerId: member.id,
  });
  await changeActionStatus(member, open.id, finished.id, { status: "done", version: 1 });
  await addNote(member, open.id, { text: `Noted ${tag}` });
  await postStatusUpdate(member, open.id, { body: `Posted ${tag}` });

  const resolved = await createTestIncident(member, { title: `Resolved ${tag}` });
  await resolveIncident(member, resolved.id);
  const followUp = await addFollowUp(member, resolved.id, {
    description: `Follow up ${tag}`,
    ownerId: member.id,
    dueDate: "2099-01-08",
  });
  return {
    member,
    open: open.id,
    resolved: resolved.id,
    attempt: attempt.id,
    action: action.id,
    followUp: followUp.id,
  };
}

type Records = Awaited<ReturnType<typeof record>>;

function reads({ open, resolved }: Records): Call[] {
  const incident = "/api/incidents/[id]";
  const postmortem = `/api/incidents/${resolved}/postmortem`;
  return [
    ["get", "/api/incidents", "/api/incidents"],
    ["get", "/api/incidents/revision", "/api/incidents/revision"],
    ["get", incident, `/api/incidents/${open}`],
    ["get", `${incident}/revision`, `/api/incidents/${open}/revision`],
    ["get", `${incident}/postmortem`, postmortem],
    ["get", `${incident}/postmortem/export`, `${postmortem}/export`],
    ["get", "/api/follow-ups", "/api/follow-ups"],
    ["get", "/api/status", "/api/status"],
    ["get", "/api/me/overdue-updates", "/api/me/overdue-updates"],
    ["get", "/api/me/preferences", "/api/me/preferences"],
    ["get", "/api/users", "/api/users"],
  ];
}

/** Every write to the team's records. A person's own settings are not one. */
function writes(ids: Records, invitee: string): Call[] {
  const { member, open, resolved, attempt, action, followUp } = ids;
  const route = "/api/incidents/[id]";
  const path = `/api/incidents/${open}`;
  const done = `/api/incidents/${resolved}`;
  const followUps = `${route}/postmortem/follow-ups`;
  return [
    ["post", "/api/incidents", "/api/incidents", { title: "Not allowed", severity: "SEV1" }],
    ["patch", route, path, { severity: "SEV1", version: 1 }],
    ["post", `${route}/attempts`, `${path}/attempts`, { description: "No", outcome: "worked" }],
    [
      "patch",
      `${route}/attempts/[attemptId]`,
      `${path}/attempts/${attempt}`,
      { outcome: "worked", version: 1 },
    ],
    ["post", `${route}/actions`, `${path}/actions`, { description: "No", ownerId: member.id }],
    [
      "patch",
      `${route}/actions/[actionId]`,
      `${path}/actions/${action}`,
      { status: "done", version: 1 },
    ],
    ["post", `${route}/notes`, `${path}/notes`, { text: "Not allowed" }],
    ["post", `${route}/status-updates`, `${path}/status-updates`, { body: "Not allowed" }],
    ["post", `${route}/resolve`, `${path}/resolve`],
    ["post", `${route}/reopen`, `${done}/reopen`],
    [
      "patch",
      `${route}/postmortem/sections`,
      `${done}/postmortem/sections`,
      { summary: "Not allowed", version: 1 },
    ],
    [
      "post",
      followUps,
      `${done}/postmortem/follow-ups`,
      { description: "No", ownerId: member.id, dueDate: "2099-01-08" },
    ],
    [
      "patch",
      `${followUps}/[followUpId]`,
      `${done}/postmortem/follow-ups/${followUp}`,
      { done: true, version: 1 },
    ],
    ["post", "/api/users", "/api/users", { email: invitee, role: "member" }],
    ["patch", "/api/users/[id]", `/api/users/${member.id}`, { role: "viewer" }],
  ];
}

const ownSettings: Call = [
  "patch",
  "/api/me/preferences",
  "/api/me/preferences",
  { statusEmails: false },
];

const send = (page: Page, origin: string, [method, , path, data]: Call) =>
  page.request[method](path, { data, headers: { origin } });

/** What the writes above could have changed. Other tests share the database. */
async function stored({ member, open, resolved }: Records, invitee: string) {
  const db = getDb();
  return {
    incidents: await db.incident.findMany({
      where: { id: { in: [open, resolved] } },
      orderBy: { id: "asc" },
      include: {
        timeline: { orderBy: { id: "asc" } },
        attempts: { orderBy: { id: "asc" } },
        actions: { orderBy: { id: "asc" } },
        statusUpdates: { orderBy: { id: "asc" } },
        postmortem: { include: { sections: { orderBy: { id: "asc" } }, followUps: true } },
      },
    }),
    member: await db.user.findUniqueOrThrow({ where: { id: member.id } }),
    declared: await db.incident.count({ where: { title: "Not allowed" } }),
    invited: await db.user.count({ where: { email: invitee } }),
  };
}

test("the lists below name every route and page that needs a session", () => {
  const ids = { member: { id: "m" }, open: "o", resolved: "r" } as Records;
  const listed = [...reads(ids), ...writes(ids, "a@example.com"), ownSettings];
  expect(listed.map(([method, route]) => `${method} ${route}`).sort()).toEqual(apiRoutes());
  expect(Object.keys(pages(ids, "")).sort()).toEqual(appPages());
});

/**
 * Each page's address, and what a viewer finds in it: the names of its controls, or where the
 * viewer is sent instead.
 */
function pages(
  { open, resolved }: Records,
  tag: string,
): { [route: string]: { path: string; controls?: string[]; sentTo?: string } } {
  return {
    "/status": { path: "/status", controls: [] },
    // Searching and filtering change nothing.
    "/incidents": {
      path: `/incidents?q=${tag}`,
      controls: ["Search title", "Status", "Severity", "Type", "Clear"],
    },
    // Unfolds the finished actions.
    "/incidents/[id]": { path: `/incidents/${open}`, controls: ["1 done"] },
    "/incidents/[id]/postmortem": { path: `/incidents/${resolved}/postmortem`, controls: [] },
    "/follow-ups": { path: "/follow-ups", controls: [] },
    // The viewer's own settings.
    "/account": { path: "/account", controls: ["Email me status updates", "Sign out"] },
    "/incidents/new": { path: "/incidents/new", sentTo: "/status" },
    "/users": { path: "/users", sentTo: "/status" },
  };
}

/** The label of each control in the page's main part, or its text where it has none. */
const controls = (page: Page) =>
  page
    .locator("main")
    .locator("button, input, select, textarea, [contenteditable]")
    .evaluateAll((found) =>
      found.map((control) => {
        const { labels } = control as HTMLInputElement;
        return (labels?.[0]?.textContent || control.textContent || "").trim();
      }),
    );

test("F08-TC19 E2E-09 a viewer sees every screen and can change nothing", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const viewer = await createNamedUser("Vic", "viewer");
  const tag = `ro${viewer.id.slice(-8)}`;
  const ids = await record(tag);
  const invitee = uniqueEmail();
  const page = await newPerson(browser);
  await signIn(page, viewer.email);

  for (const [route, { path, controls: expected, sentTo }] of Object.entries(pages(ids, tag))) {
    await page.goto(path);
    if (sentTo) {
      await expect(page, route).toHaveURL(sentTo);
      continue;
    }
    await expect(page.getByRole("heading", { level: 1 }), route).toBeVisible();
    await expect.poll(() => controls(page), { message: route }).toEqual(expected);
    // By address: other tests' incidents are listed here too, whatever their titles say.
    const forbidden = page.locator('a[href="/incidents/new"], a[href="/users"]');
    await expect(forbidden, route).toHaveCount(0);
  }

  const before = await stored(ids, invitee);
  for (const call of writes(ids, invitee)) {
    const response = await send(page, baseURL!, call);
    expect(response.status(), call.slice(0, 3).join(" ")).toBe(403);
    expect((await response.json()).error.code).toBe("forbidden");
  }
  expect(await stored(ids, invitee)).toEqual(before);

  for (const call of reads(ids)) {
    const response = await send(page, baseURL!, call);
    // Managing users is for admins.
    expect(response.status(), call[2]).toBe(call[1] === "/api/users" ? 403 : 200);
  }
});

test("F08-TC20 E2E-09 a signed-out client gets no data from any route or page", async ({
  browser,
  baseURL,
}) => {
  const viewer = await createNamedUser("Vic", "viewer");
  const tag = `so${viewer.id.slice(-8)}`;
  const ids = await record(tag);
  const invitee = uniqueEmail();
  const page = await newPerson(browser);
  const before = await stored(ids, invitee);
  const secrets = [tag, ids.member.name, ids.member.email];
  const expectNone = (body: string, from: string) => {
    for (const secret of secrets) expect(body, from).not.toContain(secret);
  };

  for (const call of [...reads(ids), ...writes(ids, invitee), ownSettings]) {
    const response = await send(page, baseURL!, call);
    const from = call.slice(0, 3).join(" ");
    expect(response.status(), from).toBe(401);
    const body = await response.text();
    expect(Object.keys(JSON.parse(body)), from).toEqual(["error"]);
    expectNone(body, from);
  }
  expect(await stored(ids, invitee)).toEqual(before);

  // The search term is left out: it would be in the answer because it was in the question.
  const paths = Object.values(pages(ids, tag)).map(({ path }) => path.split("?")[0]!);
  for (const path of ["/", ...paths]) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toMatch(/^\/sign-in/);
    expectNone(await response.text(), path);

    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveText("Sign in");
    expectNone(await page.content(), path);
  }
});
