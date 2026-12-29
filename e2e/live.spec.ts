import { type Browser, expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import {
  changeSeverity,
  createNamedUser,
  createTestIncident,
  declareIncident,
  roles,
  severityOnScreen,
  timeline,
  watchRefetches,
} from "./helpers/incidents";
import { newPerson, signIn, submitSignIn } from "./helpers/users";

/** The longest a change may take to show up (NFR-01). */
const LIVE = { timeout: 30_000 };

type NamedUser = Awaited<ReturnType<typeof createNamedUser>>;

/** The browser writes the times, so seeing one means the page's script has taken over. */
const ready = (page: Page) => expect(page.locator("main time").first()).toHaveText(/\d/);

/** The declare title drafts kept in this tab. */
const drafts = (page: Page) =>
  page.evaluate(() => Object.keys(window.sessionStorage).filter((key) => key.startsWith("draft:")));

/** A page of their own for one person, signed in and at `path`. */
async function open(browser: Browser, user: NamedUser, path: string): Promise<Page> {
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await page.goto(path);
  if (path !== "/incidents/new") await ready(page);
  return page;
}

/** The badge in the incident's header, which is found even behind an open dialog. */
const headerText = (page: Page, text: string) =>
  page.locator("main header").getByText(text, { exact: true });

const incidentRow = (id: string) => getDb().incident.findUniqueOrThrow({ where: { id } });

/** Records and accepts any dialog the browser raises, such as the warning on leaving. */
function watchDialogs(page: Page): string[] {
  const seen: string[] = [];
  page.on("dialog", (dialog) => {
    seen.push(dialog.type());
    void dialog.accept();
  });
  return seen;
}

test("F03-TC07 E2E-06 changes reach an incident page and the list that are already open", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const incident = await createTestIncident(member, { title: `Watched ${viewer.id.slice(-6)}` });
  const path = `/incidents/${incident.id}`;
  const watching = await open(browser, viewer, path);
  const list = await watching.context().newPage();
  await list.goto("/incidents");
  await ready(list);
  await expect(list.getByRole("row").filter({ hasText: incident.title })).toContainText("SEV3");
  for (const page of [watching, list]) {
    await expect(page.getByText("Live · updated just now")).toBeVisible();
    // Gone if the page is ever reloaded.
    await page.evaluate(() => Object.assign(window, { notReloaded: true }));
  }

  const editor = await open(browser, member, path);
  await changeSeverity(editor, "SEV1");
  await editor.goto("/incidents");
  const title = `Declared meanwhile ${viewer.id.slice(-6)}`;
  await declareIncident(editor, { title, severity: "SEV2" });

  await expect(severityOnScreen(watching)).toContainText("SEV1", LIVE);
  await expect(timeline(watching).first()).toContainText("Severity changed from SEV3 to SEV1");
  await expect(watching.getByText("Updated with the latest changes")).toBeVisible();
  await expect(list.getByRole("row").filter({ hasText: title })).toBeVisible(LIVE);
  await expect(list.getByRole("row").filter({ hasText: incident.title })).toContainText("SEV1");
  for (const page of [watching, list]) {
    expect(await page.evaluate(() => "notReloaded" in window)).toBe(true);
  }
});

test("F03-TC07 an unchanged incident page is checked but not refetched", async ({ browser }) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  const page = await open(browser, member, `/incidents/${incident.id}`);
  const seen = watchRefetches(page);

  await expect.poll(() => seen.checks, { timeout: 60_000 }).toBeGreaterThanOrEqual(3);
  await expect(page).toHaveURL(`/incidents/${incident.id}`);
  expect(seen.refetches).toBe(0);

  // The same watch does see a refresh, once there is a change.
  await getDb().incident.update({
    where: { id: incident.id },
    data: { revision: { increment: 1 } },
  });
  await expect.poll(() => seen.refetches, LIVE).toBeGreaterThan(0);
});

test("a long unbroken title does not widen the incident page or list on a phone", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member, { title: "x".repeat(60) });
  const page = await open(browser, member, `/incidents/${incident.id}`);
  await page.setViewportSize({ width: 360, height: 740 });

  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(incident.title);
  expect(await width()).toBeLessThanOrEqual(360);

  await page.goto("/incidents");
  await expect(page.getByRole("link", { name: incident.title })).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(360);
});

test("F03-TC08 E2E-15 a lost connection is shown until it is back", async ({ browser }) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  const page = await open(browser, member, `/incidents/${incident.id}`);
  const banner = page.getByText(/^Not updating\. Last updated \d{2}:\d{2}$/);
  const indicator = page.getByText(/^Not updating · last updated \d{2}:\d{2}$/);
  const live = page.getByText("Live · updated just now");

  for (const path of [`/incidents/${incident.id}`, "/incidents"]) {
    await page.goto(path);
    await ready(page);
    await expect(live).toBeVisible();
    await page.context().setOffline(true);
    await expect(banner).toBeVisible();
    await expect(indicator).toBeVisible();
    await page.context().setOffline(false);
    await expect(live).toBeVisible();
    await expect(page.getByText(/Not updating/)).toHaveCount(0);
  }

  // The browser still thinks it is online, but the checks fail.
  await page.route("**/revision", (route) => route.abort());
  await expect(banner).toBeVisible(LIVE);
  await expect(indicator).toBeVisible();
  await page.unroute("**/revision");
  await expect(live).toBeVisible(LIVE);
  await expect(banner).toHaveCount(0);
});

test("F03-TC17 a declare title is kept in the tab until sign-out", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const other = await createNamedUser("Theo");
  const page = await open(browser, member, "/incidents/new");
  const title = page.getByLabel("Title");

  async function signOut() {
    await page.getByRole("link", { name: "Account" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/sign-in");
  }
  async function typeTitle() {
    await title.click();
    await title.pressSequentially("Payments are down");
    await expect.poll(() => drafts(page)).toHaveLength(1);
  }

  await typeTitle();
  // Closing the tab warns, and staying keeps the text.
  const warning = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const dialog = await warning;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await expect(title).toHaveValue("Payments are down");

  const seen = watchDialogs(page);
  await page.reload();
  await expect(title).toHaveValue("Payments are down");
  expect(seen).toEqual(["beforeunload"]);

  for (const next of [member, other]) {
    await signOut();
    await signIn(page, next.email);
    await page.goto("/incidents/new");
    expect(await drafts(page)).toEqual([]);
    await expect(title).toHaveValue("");
    await typeTitle();
  }
});

test("F03-TC19 E2E-15 an ended session comes back to the typed title", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const page = await open(browser, member, "/incidents/new");
  const title = `Search is down ${member.id.slice(-6)}`;
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Severity").selectOption("SEV2");
  await expect.poll(() => drafts(page)).toHaveLength(1);
  const seen = watchDialogs(page);

  await getDb().session.deleteMany({ where: { userId: member.id } });
  await page.getByRole("button", { name: "Declare incident" }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Fincidents%2Fnew");
  await submitSignIn(page, member.email);

  await expect(page).toHaveURL("/incidents/new");
  await expect(page.getByLabel("Title")).toHaveValue(title);
  expect(seen).toEqual([]);

  // Once declared, the draft is gone.
  await page.getByLabel("Severity").selectOption("SEV2");
  await page.getByRole("button", { name: "Declare incident" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await page.getByRole("link", { name: "Declare incident" }).click();
  await expect(page.getByLabel("Title")).toHaveValue("");
});

test("a title typed before the page's script is ready is kept", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const page = await open(browser, member, "/incidents");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/incidents/new", { waitUntil: "commit" });
  await page.getByLabel("Title").fill("Typed early");
  release();

  await expect
    .poll(() => page.evaluate(() => Object.values(window.sessionStorage).join()))
    .toContain("Typed early");
  await expect(page.getByLabel("Title")).toHaveValue("Typed early");
});

test("F03-TC20 opening an incident signed out returns to it after sign-in", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member, { title: `Linked ${member.id.slice(-6)}` });
  const path = `/incidents/${incident.id}`;
  const signInPath = `/sign-in?next=${encodeURIComponent(path)}`;
  const page = await newPerson(browser);

  await page.goto(path);
  await expect(page).toHaveURL(signInPath);
  await submitSignIn(page, member.email);
  await expect(page).toHaveURL(path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(incident.title);

  // The open page's own check notices that the session has ended.
  await getDb().session.deleteMany({ where: { userId: member.id } });
  await expect(page).toHaveURL(signInPath, LIVE);
  await submitSignIn(page, member.email);
  await expect(page).toHaveURL(path);
});

for (const choice of ["Use mine", "Keep theirs"] as const) {
  test(`F03-TC24 E2E-07 two members change severity, then ${choice}`, async ({ browser }) => {
    test.setTimeout(90_000);
    const first = await createNamedUser("Mia");
    const second = await createNamedUser("Theo");
    const incident = await createTestIncident(first);
    const path = `/incidents/${incident.id}`;
    const theirs = await open(browser, first, path);
    const mine = await open(browser, second, path);

    const trigger = mine.getByRole("button", { name: "Change severity" });
    await trigger.click();
    const dialog = mine.getByRole("alertdialog");
    await dialog.getByLabel("New severity").selectOption("SEV1");
    await changeSeverity(theirs, "SEV2");
    // The live update arrives behind the dialog. The choice still replaces what was there before.
    await expect(headerText(mine, "SEV2")).toBeVisible(LIVE);
    await expect(dialog.getByLabel("New severity")).toHaveValue("SEV1");
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(dialog).toBeHidden();

    const warning = roles(mine).getByText("Someone else changed this to SEV2. You chose SEV1.");
    await expect(warning).toBeVisible();
    await expect(trigger).toBeFocused();
    expect(await incidentRow(incident.id)).toMatchObject({ severity: "SEV2", severityVersion: 2 });

    await roles(mine).getByRole("button", { name: choice }).click();
    await expect(warning).toBeHidden();
    await expect(trigger).toBeFocused();
    const kept = choice === "Use mine" ? "SEV1" : "SEV2";
    await expect(headerText(mine, kept)).toBeVisible();
    if (choice === "Use mine") {
      await expect(timeline(mine).first()).toContainText("Severity changed from SEV2 to SEV1");
    }
    expect(await incidentRow(incident.id)).toMatchObject({
      severity: kept,
      severityVersion: choice === "Use mine" ? 3 : 2,
    });
  });
}

test("F03-TC25 lead and owner changed by two members give the same choice", async ({ browser }) => {
  test.setTimeout(120_000);
  const first = await createNamedUser("Mia");
  const second = await createNamedUser("Theo");
  const third = await createNamedUser("Lena");
  const incident = await createTestIncident(first);
  const path = `/incidents/${incident.id}`;
  const theirs = await open(browser, first, path);
  const mine = await open(browser, second, path);
  const lead = roles(mine).getByLabel("Lead");
  const owner = roles(mine).getByLabel("Communications owner");
  const warning = (to: string, chose: string) =>
    roles(mine).getByText(`Someone else changed this to ${to}. You chose ${chose}.`);

  // Opened with the mouse before the other change, which then shows up under the open drop-down.
  await lead.click();
  await roles(theirs).getByLabel("Lead").selectOption(second.id);
  await expect(lead).toHaveValue(second.id, LIVE);
  await expect(lead).toBeFocused();
  await lead.selectOption(third.id);
  await expect(warning(second.name, third.name)).toBeVisible();
  expect(await incidentRow(incident.id)).toMatchObject({ leadId: second.id, leadVersion: 2 });
  await roles(mine).getByRole("button", { name: "Use mine" }).click();
  await expect(warning(second.name, third.name)).toBeHidden();
  await expect(lead).toBeFocused();
  await expect(lead).toHaveValue(third.id);
  await expect.poll(() => incidentRow(incident.id)).toMatchObject({ leadId: third.id });

  // Opened again after an update, while it still has focus: what is on screen now has been seen.
  await expect(roles(theirs).getByLabel("Lead")).toHaveValue(third.id, LIVE);
  await roles(theirs).getByLabel("Lead").click();
  await roles(theirs).getByLabel("Lead").selectOption(first.id);
  await expect(lead).toHaveValue(first.id, LIVE);
  await lead.click();
  await lead.selectOption(second.id);
  await expect
    .poll(() => incidentRow(incident.id))
    .toMatchObject({
      leadId: second.id,
      leadVersion: 5,
    });
  await expect(roles(mine).getByRole("button", { name: "Use mine" })).toHaveCount(0);

  // The owner, reached by keyboard, and keeping theirs.
  await owner.focus();
  await roles(theirs).getByLabel("Communications owner").selectOption(first.id);
  await expect.poll(() => incidentRow(incident.id)).toMatchObject({ commsOwnerId: first.id });
  await owner.selectOption(third.id);
  await expect(warning(first.name, third.name)).toBeVisible();
  await roles(mine).getByRole("button", { name: "Keep theirs" }).click();
  await expect(warning(first.name, third.name)).toBeHidden();
  await expect(owner).toBeFocused();
  await expect(owner).toHaveValue(first.id);
  expect(await incidentRow(incident.id)).toMatchObject({
    commsOwnerId: first.id,
    commsOwnerVersion: 2,
  });
});
