import { readFile } from "node:fs/promises";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import { addAction } from "@/server/incidents/actions";
import { addAttempt } from "@/server/incidents/attempts";
import { changeImpact, changeUnderstanding } from "@/server/incidents/picture";
import { resolveIncident } from "@/server/incidents/resolve";
import { postStatusUpdate } from "@/server/status/post-update";
import { createNamedUser, createTestIncident, timeline } from "./helpers/incidents";
import { newPerson, signIn } from "./helpers/users";

/** The longest a change may take to show up (NFR-01). */
const LIVE = { timeout: 30_000 };
const WARNING = "Do not paste passwords, keys or customer data.";
const UNSAVED = "This incident was resolved. Reopen it to save.";
const RESOLVED = "This incident is resolved. Reopen it to make changes.";
const SECTIONS = ["Summary", "Root cause", "What went well", "What to improve"] as const;

type NamedUser = Awaited<ReturnType<typeof createNamedUser>>;
type Section = (typeof SECTIONS)[number];

/** The browser writes the times, so seeing one means the page's script has taken over. */
const ready = (page: Page) => expect(page.locator("main time").first()).toHaveText(/\d/);

async function goTo(page: Page, path: string) {
  await page.goto(path);
  await ready(page);
}

/** A page of their own for one person, signed in and at `path`. */
async function open(browser: Browser, user: NamedUser, path: string): Promise<Page> {
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await goTo(page, path);
  return page;
}

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const textbox = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const header = (page: Page) => page.locator("main header");
const dialog = (page: Page) => page.getByRole("alertdialog");
const exportLink = (page: Page) => page.getByRole("link", { name: "Export Markdown" });
const fact = (page: Page, term: string) =>
  region(page, "Facts from the incident")
    .locator("dl > div")
    .filter({ has: page.getByRole("term").getByText(term, { exact: true }) })
    .getByRole("definition");

/** Presses Resolve or Reopen and agrees. */
async function confirmAs(page: Page, name: "Resolve" | "Reopen") {
  await button(page, name).click();
  await dialog(page).getByRole("button", { name, exact: true }).click();
  await expect(dialog(page)).toBeHidden();
}

async function saveSection(page: Page, label: Section, text: string) {
  await button(page, `Edit ${label.toLowerCase()}`).click();
  await textbox(page, label).fill(text);
  await button(page, "Save").click();
  await expect(textbox(page, label)).toHaveCount(0);
}

async function download(page: Page) {
  const [file] = await Promise.all([page.waitForEvent("download"), exportLink(page).click()]);
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), "utf8") };
}

const incidentRow = (id: string) => getDb().incident.findUniqueOrThrow({ where: { id } });

/** An open incident with every fact a postmortem shows. */
async function filledIncident(author: NamedUser, title: string, isPractice = false) {
  const incident = await createTestIncident(author, { title, severity: "SEV2", isPractice });
  const { id } = incident;
  await changeImpact(author, id, { impact: "Checkout fails for some", version: 1 });
  await changeUnderstanding(author, id, { understanding: "Pool exhausted", version: 1 });
  await addAttempt(author, id, { description: "Restarted payments", outcome: "did_not_work" });
  await addAction(author, id, { description: "Roll back the deploy", ownerId: author.id });
  await postStatusUpdate(author, id, { body: "We are rolling back." });
  return incident;
}

test("F07-TC05 Resolve and Reopen are confirmed first, and Resolve opens the postmortem", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  await addAction(member, incident.id, { description: "Still open", ownerId: member.id });
  const path = `/incidents/${incident.id}`;
  const page = await open(browser, member, path);
  await expect(page.getByRole("link", { name: "View the postmortem" })).toHaveCount(0);
  await expect(button(page, "Reopen")).toHaveCount(0);

  await button(page, "Resolve").click();
  await expect(dialog(page)).toContainText("Resolve incident?");
  await expect(dialog(page)).toContainText(
    "The time is recorded and a postmortem draft is created.",
  );
  // No warning about the open action.
  await expect(dialog(page)).not.toContainText("Still open");
  await expect(dialog(page)).not.toContainText(/action/i);
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(button(page, "Resolve")).toBeFocused();
  expect(await incidentRow(incident.id)).toMatchObject({ status: "open", resolvedAt: null });

  // The postmortem is held back, as on a slow connection.
  const arrive = Promise.withResolvers<void>();
  await page.route(
    (url) => url.pathname === `${path}/postmortem`,
    async (route) => {
      await arrive.promise;
      await route.continue();
    },
  );
  await confirmAs(page, "Resolve");
  // Still on the incident: the button shows that it is busy and asks nothing again.
  const busy = header(page).locator("button[aria-busy]");
  await expect(busy).toBeVisible();
  await busy.click({ force: true });
  await expect(dialog(page)).toHaveCount(0);
  arrive.resolve();
  await expect(page).toHaveURL(`${path}/postmortem`);
  await expect(heading(page)).toHaveText(`Postmortem: ${incident.title}`);

  // Going back restores the page as it was left. It catches up well before the next 10 s check.
  await page.goBack();
  await expect(page).toHaveURL(path);
  await expect(button(page, "Reopen")).toBeVisible({ timeout: 4_000 });
  await expect(button(page, "Resolve")).toHaveCount(0);

  await button(page, "Reopen").click();
  await expect(dialog(page)).toContainText("The incident becomes open again. Its record is kept.");
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  expect(await incidentRow(incident.id)).toMatchObject({ status: "resolved" });
  await confirmAs(page, "Reopen");
  await expect(button(page, "Resolve")).toBeVisible();
  await expect(button(page, "Resolve")).toBeFocused();
  await expect(timeline(page).first()).toContainText("Incident reopened");
  expect(await incidentRow(incident.id)).toMatchObject({ status: "open", resolvedAt: null });
});

test("F07-TC11 a resolved incident offers only Reopen and its postmortem", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const incident = await filledIncident(member, "Resolved checkout");
  await resolveIncident(member, incident.id);
  const path = `/incidents/${incident.id}`;
  const page = await open(browser, member, path);
  const main = page.getByRole("main");

  await expect(main.locator("form")).toHaveCount(0);
  await expect(main.getByRole("textbox")).toHaveCount(0);
  await expect(main.getByRole("combobox")).toHaveCount(0);
  await expect(main.getByRole("button")).toHaveText(["Reopen"]);

  await page.getByRole("link", { name: "View the postmortem" }).click();
  await expect(page).toHaveURL(`${path}/postmortem`);
  await expect(heading(page)).toHaveText("Postmortem: Resolved checkout");
  await page.getByRole("link", { name: "Back to the incident" }).click();
  await expect(page).toHaveURL(path);

  await confirmAs(page, "Reopen");
  await expect(main.getByRole("button", { name: "Edit impact" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Add fix" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Add action" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Add to timeline" })).toBeVisible();
  await expect(page.getByLabel("Status of: Roll back the deploy")).toBeVisible();
  await expect(page.getByLabel("Lead")).toBeVisible();
  // It can still be edited while reopened, so the way to it stays, after a reload too.
  await page.reload();
  await page.getByRole("link", { name: "View the postmortem" }).click();
  await expect(page).toHaveURL(`${path}/postmortem`);
  await expect(page.getByRole("button", { name: "Edit summary" })).toBeVisible();
});

test("F07-TC12 text being typed when someone else resolves is kept and saved after a reopen", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const first = await createNamedUser("Mia");
  const second = await createNamedUser("Theo");
  const incident = await createTestIncident(first);
  const path = `/incidents/${incident.id}`;
  const resolver = await open(browser, first, path);
  const typist = await open(browser, second, path);
  const impact = region(typist, "Impact");
  const history = region(typist, "Timeline");

  await button(typist, "Edit impact").click();
  await textbox(typist, "Impact").fill("Half of checkouts fail");
  await textbox(typist, "Note or link").fill("Paged the database team");

  await confirmAs(resolver, "Resolve");

  // Nothing was pressed: the live update alone says why the text cannot be saved.
  await expect(impact.getByRole("alert")).toHaveText(UNSAVED, LIVE);
  await expect(impact).toContainText("Half of checkouts fail");
  await expect(history.getByRole("alert")).toHaveText(UNSAVED);
  await expect(history).toContainText("Paged the database team");
  await expect(typist.getByRole("main").getByRole("textbox")).toHaveCount(0);

  await goTo(resolver, path);
  await confirmAs(resolver, "Reopen");
  await expect(textbox(typist, "Impact")).toHaveValue("Half of checkouts fail", LIVE);
  await expect(textbox(typist, "Note or link")).toHaveValue("Paged the database team");
  await expect(typist.getByText(UNSAVED)).toHaveCount(0);
  await button(typist, "Save").click();
  await expect(textbox(typist, "Impact")).toHaveCount(0);
  await expect(impact).toContainText("Half of checkouts fail");
  await button(typist, "Add to timeline").click();
  await expect(timeline(typist).first()).toContainText("Paged the database team");
  expect(await incidentRow(incident.id)).toMatchObject({ impact: "Half of checkouts fail" });
});

test("F07-TC12 a focused drop-down that a resolve takes away leaves a message", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  await addAction(member, incident.id, { description: "Roll back", ownerId: member.id });
  await addAttempt(member, incident.id, { description: "Restarted", outcome: "unknown" });
  const path = `/incidents/${incident.id}`;
  const blocks = [
    ["Roles", "Lead"],
    ["Actions", "Status of: Roll back"],
    ["Attempted fixes", "Outcome of: Restarted"],
  ] as const;
  const pages: Page[] = [];
  for (const [, label] of blocks) {
    const page = await open(browser, member, path);
    await page.getByLabel(label).focus();
    pages.push(page);
  }

  await resolveIncident(member, incident.id);

  for (const [index, [block]] of blocks.entries()) {
    const page = pages[index];
    await expect(region(page, block).getByText(RESOLVED)).toBeVisible(LIVE);
    // Only where the focus was.
    await expect(page.getByText(RESOLVED)).toHaveCount(1);
  }
});

test("F07 a member who confirms after someone else did is told, and the page catches up", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const first = await createNamedUser("Mia");
  const second = await createNamedUser("Theo");
  const incident = await createTestIncident(first);
  const path = `/incidents/${incident.id}`;
  const theirs = await open(browser, first, path);
  const mine = await open(browser, second, path);

  for (const [name, message, next] of [
    ["Resolve", "This incident was already resolved.", "Reopen"],
    ["Reopen", "This incident was already reopened.", "Resolve"],
  ] as const) {
    await button(mine, name).click();
    await goTo(theirs, path);
    await confirmAs(theirs, name);
    // The open dialog keeps its question while the page behind it moves on.
    await expect(header(mine).getByText(next === "Reopen" ? "Resolved" : "Open")).toBeVisible(LIVE);
    await expect(dialog(mine)).toContainText(`${name} incident?`);
    await dialog(mine).getByRole("button", { name, exact: true }).click();

    await expect(dialog(mine)).toBeHidden();
    await expect(header(mine)).toContainText(message);
    await expect(button(mine, next)).toBeFocused();
    await expect(mine).toHaveURL(path);
  }
  const entries = await getDb().timelineEntry.count({
    where: { incidentId: incident.id, type: { in: ["incident_resolved", "incident_reopened"] } },
  });
  expect(entries).toBe(2);
});

test("F07 the postmortem of an incident never resolved says there is none", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  const page = await newPerson(browser);
  await signIn(page, member.email);

  const response = await page.goto(`/incidents/${incident.id}/postmortem`);
  expect(response?.status()).toBe(404);
  await expect(heading(page)).toHaveText("No postmortem yet");
  await expect(page.getByText("It is created when the incident is resolved.")).toBeVisible();
  await page.getByRole("link", { name: "Back to the incident" }).click();
  await expect(heading(page)).toHaveText(incident.title);
});

test("F07-TC23 every section shows the secrets warning and HTML as text", async ({ browser }) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  await resolveIncident(member, incident.id);
  const page = await open(browser, member, `/incidents/${incident.id}/postmortem`);
  const dialogs: string[] = [];
  page.on("dialog", (raised) => {
    dialogs.push(raised.message());
    void raised.dismiss();
  });

  for (const label of SECTIONS) {
    const section = region(page, label);
    await expect(section).toContainText("Not written yet.");
    const markup = `<img src=x onerror=alert(1)> <b>${label}</b>\nsecond line`;
    await button(page, `Edit ${label.toLowerCase()}`).click();
    await expect(textbox(page, label)).toHaveAccessibleDescription(WARNING);
    await expect(section.getByText(WARNING)).toBeVisible();
    await textbox(page, label).fill(markup);
    await button(page, "Save").click();
    await expect(textbox(page, label)).toHaveCount(0);
    await expect(section.getByRole("paragraph")).toHaveText(markup, { useInnerText: true });
    await expect(section.locator("img, b")).toHaveCount(0);
  }

  await page.reload();
  await expect(region(page, "Summary")).toContainText("<b>Summary</b>");
  await expect(page.locator("main img, main b")).toHaveCount(0);
  expect(dialogs).toEqual([]);
});

test("F07-TC27 F07-TC30 E2E-13 a practice postmortem and its export are marked", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const tag = member.id.slice(-6);
  const drill = await filledIncident(member, `Drill ${tag}`, true);
  const real = await filledIncident(member, `Outage ${tag}`);
  const page = await open(browser, member, `/incidents/${drill.id}`);
  await confirmAs(page, "Resolve");

  await expect(heading(page)).toHaveText(`Postmortem: Drill ${tag}`);
  await expect(header(page).getByText("Practice", { exact: true })).toBeVisible();
  const marked = await download(page);
  expect(marked.text.split("\n")[0]).toBe(`# [PRACTICE] Drill ${tag}`);

  await resolveIncident(member, real.id);
  await goTo(page, `/incidents/${real.id}/postmortem`);
  await expect(header(page).getByText("Practice", { exact: true })).toHaveCount(0);
  expect((await download(page)).text).not.toContain("[PRACTICE]");
});

test("F07-TC28 the postmortem keeps up with another member without losing an open editor", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const first = await createNamedUser("Mia");
  const second = await createNamedUser("Theo");
  const incident = await filledIncident(first, "Watched postmortem");
  await resolveIncident(first, incident.id);
  const path = `/incidents/${incident.id}/postmortem`;
  const writer = await open(browser, first, path);
  const watcher = await open(browser, second, path);
  await expect(watcher.getByText("Live · updated just now")).toBeVisible();
  // Gone if the page is ever reloaded.
  await watcher.evaluate(() => Object.assign(window, { notReloaded: true }));
  await watcher.getByText("Timeline (", { exact: false }).click();

  await button(watcher, "Edit root cause").click();
  const box = textbox(watcher, "Root cause");
  await box.fill("A missing index");
  await saveSection(writer, "Summary", "Checkout was slow for an hour.");

  await expect(region(watcher, "Summary")).toContainText("Checkout was slow for an hour.", LIVE);
  await expect(box).toHaveValue("A missing index");
  await expect(box).toBeFocused();

  await goTo(writer, `/incidents/${incident.id}`);
  await confirmAs(writer, "Reopen");
  await expect(header(watcher).getByText("Open", { exact: true })).toBeVisible(LIVE);
  await expect(fact(watcher, "Resolved")).toHaveText("Not resolved");
  await expect(fact(watcher, "Duration")).toHaveText("Not resolved");
  await expect(region(watcher, "Facts from the incident")).toContainText("Incident reopened");
  await expect(box).toHaveValue("A missing index");
  expect(await watcher.evaluate(() => "notReloaded" in window)).toBe(true);

  // Still editable while the incident is open again.
  await button(watcher, "Save").click();
  await expect(box).toHaveCount(0);
  await expect(region(watcher, "Root cause")).toContainText("A missing index");

  await watcher.context().setOffline(true);
  await expect(watcher.getByText(/^Not updating\. Last updated \d{2}:\d{2}$/)).toBeVisible();
  await watcher.context().setOffline(false);
  await expect(watcher.getByText("Live · updated just now")).toBeVisible();
});

test("F07-TC30 F09-TC14 E2E-10 resolve and write up", async ({ browser }) => {
  test.setTimeout(150_000);
  const member = await createNamedUser("Mia");
  const tag = `q${member.id.slice(-8)}`;
  const title = `Payments failing ${tag}`;
  const incident = await filledIncident(member, title);
  // Found by the same words, and filtered out by its type.
  const drill = await createTestIncident(member, {
    title: `Drill ${tag}`,
    severity: "SEV2",
    isPractice: true,
  });
  await resolveIncident(member, drill.id);
  const path = `/incidents/${incident.id}`;
  const page = await open(browser, member, path);
  await textbox(page, "Note or link").fill("Paged the database team");
  await button(page, "Add to timeline").click();
  await expect(timeline(page).first()).toContainText("Paged the database team");

  await confirmAs(page, "Resolve");
  await expect(page).toHaveURL(`${path}/postmortem`);
  await ready(page);
  const resolved = await incidentRow(incident.id);
  expect(resolved.resolvedAt).not.toBeNull();

  // The draft holds every fact, and the sections are empty.
  await expect(header(page).getByText("SEV2")).toBeVisible();
  await expect(header(page).getByText("Resolved", { exact: true })).toBeVisible();
  await expect(fact(page, "Declared")).toHaveText(/\d{2}:\d{2} · /);
  await expect(fact(page, "Resolved")).toHaveText(/\d{2}:\d{2} · /);
  await expect(fact(page, "Duration")).toHaveText("under 1 min");
  await expect(fact(page, "Lead")).toHaveText(member.name);
  await expect(fact(page, "Communications owner")).toHaveText("None recorded");
  await expect(fact(page, "Impact")).toHaveText("Checkout fails for some");
  await expect(fact(page, "Current understanding")).toHaveText("Pool exhausted");
  const facts = region(page, "Facts from the incident");
  await expect(facts).toContainText(
    "Read from the incident record. To correct them, reopen the incident.",
  );
  for (const [list, text] of [
    ["Attempted fixes (1)", "Restarted payments"],
    ["Actions (1)", "Roll back the deploy"],
    ["Status updates (1)", "We are rolling back."],
    ["Timeline (", "Paged the database team"],
  ]) {
    const entry = facts.getByRole("listitem").filter({ hasText: text }).first();
    await expect(entry).toBeHidden();
    await facts.getByText(list, { exact: false }).click();
    await expect(entry).toBeVisible();
  }
  // Oldest first, so the record reads as a story.
  const story = facts.locator("ol > li");
  await expect(story.first()).toContainText("Incident declared as SEV2");
  await expect(story.last()).toContainText("Incident resolved");
  for (const label of SECTIONS) {
    await expect(region(page, label)).toContainText("Not written yet.");
  }

  for (const label of SECTIONS) {
    await saveSection(page, label, `${label} of ${tag}`);
    await expect(region(page, label)).toContainText(`${label} of ${tag}`);
  }
  const file = await download(page);
  expect(file.name).toMatch(
    new RegExp(`^postmortem-\\d{4}-\\d{2}-\\d{2}-payments-failing-${tag}\\.md$`),
  );
  for (const part of [
    `# ${title}`,
    "| Time zone | Asia/Kolkata |",
    "Checkout fails for some",
    "Pool exhausted",
    "Restarted payments",
    "Roll back the deploy",
    "We are rolling back.",
    "Paged the database team",
    ...SECTIONS.flatMap((label) => [`## ${label}`, `${label} of ${tag}`]),
  ]) {
    expect(file.text).toContain(part);
  }

  await goTo(page, "/incidents");
  await expect(page.getByRole("table", { name: "Resolved incidents" })).toContainText(title);
  // Only the open list, which is not there at all when nothing else is open.
  const stillOpen = page.getByRole("table", { name: "Open incidents" });
  await expect(stillOpen.getByRole("link", { name: title })).toHaveCount(0);
  await page.goto("/status");
  await expect(region(page, "Resolved in the last 7 days")).toContainText(title);
  await expect(region(page, "Open")).not.toContainText(title);

  await goTo(page, "/incidents");
  await page.getByLabel("Search title").fill(tag);
  await page.getByLabel("Status").selectOption("resolved");
  await page.getByLabel("Severity", { exact: true }).selectOption("SEV2");
  const found = page.getByRole("table", { name: "Resolved incidents" });
  await expect(found.getByRole("link")).toHaveText([title, drill.title]);
  await expect(found.getByRole("row").filter({ hasText: drill.title })).toContainText("Practice");
  await page.getByLabel("Type").selectOption({ label: "Real" });
  await expect(found.getByRole("link")).toHaveText([title]);
  await found.getByRole("link", { name: title }).click();
  await confirmAs(page, "Reopen");
  await expect(button(page, "Resolve")).toBeVisible();
  await confirmAs(page, "Resolve");

  await expect(page).toHaveURL(`${path}/postmortem`);
  for (const label of SECTIONS) {
    await expect(region(page, label)).toContainText(`${label} of ${tag}`);
  }
  expect(await getDb().postmortem.count({ where: { incidentId: incident.id } })).toBe(1);
});

test("F07 a long unbroken name does not make the postmortem scroll sideways", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  await resolveIncident(member, incident.id);
  const page = await open(browser, member, `/incidents/${incident.id}/postmortem`);
  await page.setViewportSize({ width: 320, height: 640 });
  const facts = region(page, "Facts from the incident");
  await facts.locator("summary").filter({ hasText: "Timeline" }).click();
  const entry = facts.getByRole("listitem").filter({ hasText: "Incident resolved" });
  // Written into the page: a real name this long would widen the lists that other specs measure.
  await entry
    .locator("p")
    .last()
    .evaluate((line) => line.prepend(`${"M".repeat(100)} `));

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("F07-TC21 E2E-09 a viewer reads and exports; others are refused", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const title = `Guarded ${viewer.id.slice(-6)}`;
  const resolved = await filledIncident(member, title);
  await resolveIncident(member, resolved.id);
  const stillOpen = await createTestIncident(member);
  const page = await open(browser, viewer, `/incidents/${stillOpen.id}`);
  await expect(button(page, "Resolve")).toHaveCount(0);

  await goTo(page, `/incidents/${resolved.id}`);
  await expect(button(page, "Reopen")).toHaveCount(0);
  await page.getByRole("link", { name: "View the postmortem" }).click();
  await expect(heading(page)).toHaveText(`Postmortem: ${title}`);
  const main = page.getByRole("main");
  await expect(main.locator("form, textarea, input, select, button")).toHaveCount(0);
  expect((await download(page)).text).toContain(title);

  const origin = new URL(page.url()).origin;
  const before = await incidentRow(resolved.id);
  const writes = (request: Page["request"]) => [
    request.post(`/api/incidents/${stillOpen.id}/resolve`, { headers: { origin } }),
    request.post(`/api/incidents/${resolved.id}/reopen`, { headers: { origin } }),
    request.patch(`/api/incidents/${resolved.id}/postmortem/sections`, {
      headers: { origin },
      data: { summary: "Changed", version: 1 },
    }),
  ];
  for (const response of await Promise.all(writes(page.request))) {
    expect(response.status()).toBe(403);
  }

  const stranger = await newPerson(browser);
  const reads = ["postmortem", "postmortem/export"].map((route) =>
    stranger.request.get(`/api/incidents/${resolved.id}/${route}`),
  );
  for (const response of await Promise.all([...reads, ...writes(stranger.request)])) {
    expect(response.status()).toBe(401);
    expect(await response.text()).not.toContain(title);
  }
  const postmortemPath = `/incidents/${resolved.id}/postmortem`;
  await stranger.goto(postmortemPath);
  await expect(stranger).toHaveURL(`/sign-in?next=${encodeURIComponent(postmortemPath)}`);
  await expect(stranger.locator("body")).not.toContainText(title);

  expect(await incidentRow(resolved.id)).toEqual(before);
  expect(await incidentRow(stillOpen.id)).toMatchObject({ status: "open", revision: 1 });
});
