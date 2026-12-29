import { type Browser, expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import { createNamedUser, createTestIncident } from "./helpers/incidents";
import { newPerson, signIn, submitSignIn } from "./helpers/users";

/** The longest a change may take to show up (NFR-01). */
const LIVE = { timeout: 30_000 };

type NamedUser = Awaited<ReturnType<typeof createNamedUser>>;

/** A page of their own for one person, on the list once its script has taken over. */
async function open(browser: Browser, user: NamedUser, path = "/incidents"): Promise<Page> {
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await goTo(page, path);
  return page;
}

async function goTo(page: Page, path: string) {
  await page.goto(path);
  // The browser writes the times, so seeing one means the page's script is running.
  await expect(page.locator("main time").first()).toHaveText(/\d/);
}

const box = (page: Page) => page.getByLabel("Search title");
const status = (page: Page) => page.getByLabel("Status");
const severity = (page: Page) => page.getByLabel("Severity", { exact: true });
const type = (page: Page) => page.getByLabel("Type");
const clearButton = (page: Page) => page.getByRole("button", { name: "Clear" });
const list = (page: Page, name: "Open" | "Resolved") =>
  page.getByRole("table", { name: `${name} incidents` });
const links = (page: Page, name: "Open" | "Resolved") => list(page, name).getByRole("link");
const noMatch = (page: Page) => page.getByText("No incidents match. Clear the search or filters.");

/**
 * Incidents whose titles share a word of their own, since other tests add incidents to the same
 * lists. `tag` alone finds exactly these.
 */
async function seed(member: NamedUser) {
  const tag = `q${member.id.slice(-8)}`;
  const add = async (name: string, input: Parameters<typeof createTestIncident>[1] = {}) => {
    const title = `${name} ${tag}`;
    const { id } = await createTestIncident(member, { title, ...input });
    return { id, title };
  };
  const checkout = await add("Checkout down", { severity: "SEV1" });
  const drill = await add("Drill search slow", { severity: "SEV2", isPractice: true });
  const emails = await add("Emails delayed", { severity: "SEV2" });
  await resolve(emails.id);
  return { tag, add, checkout, drill, emails };
}

/** As a change by another member, which the list's token shows. */
async function resolve(id: string) {
  await getDb().incident.update({
    where: { id },
    data: { status: "resolved", resolvedAt: new Date(), revision: { increment: 1 } },
  });
}

test("F09-TC09 a search with no match says so, and Clear brings the full lists back", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const { tag, checkout, emails } = await seed(member);
  const page = await open(browser, member);
  await expect(clearButton(page)).toHaveCount(0);
  await expect(box(page)).toHaveAttribute("maxlength", "150");

  await box(page).pressSequentially(`absent ${tag}`);
  await expect(noMatch(page)).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page).toHaveURL(`/incidents?q=absent+${tag}`);
  await expect(box(page)).toBeFocused();

  await clearButton(page).click();
  await expect(page).toHaveURL("/incidents");
  await expect(noMatch(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: checkout.title })).toBeVisible();
  await expect(page.getByRole("link", { name: emails.title })).toBeVisible();
  await expect(box(page)).toHaveValue("");
  await expect(box(page)).toBeFocused();
  await expect(clearButton(page)).toHaveCount(0);
});

test("F09-TC10 search and filters survive opening a result, Back and reload", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const { tag, drill } = await seed(member);
  const page = await open(browser, member);

  await box(page).fill(tag);
  await status(page).selectOption("open");
  await severity(page).selectOption("SEV2");
  await type(page).selectOption({ label: "Practice" });
  const filtered = `/incidents?q=${tag}&status=open&severity=SEV2&practice=true`;
  await expect(page).toHaveURL(filtered);

  async function expectFiltered() {
    await expect(page).toHaveURL(filtered);
    await expect(box(page)).toHaveValue(tag);
    await expect(status(page)).toHaveValue("open");
    await expect(severity(page)).toHaveValue("SEV2");
    await expect(type(page)).toHaveValue("true");
    await expect(links(page, "Open")).toHaveText([drill.title]);
    // Excluded by the status filter, so not shown as empty.
    await expect(page.getByRole("heading", { name: "Resolved" })).toHaveCount(0);
  }
  await expectFiltered();

  await page.getByRole("link", { name: drill.title }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(drill.title);
  await page.goBack();
  await expectFiltered();
  await page.reload();
  await expectFiltered();

  // The navigation link leads to the unfiltered list, and Back returns to the filtered one.
  await page.getByRole("link", { name: "Incidents", exact: true }).click();
  await expect(page).toHaveURL("/incidents");
  await expect(box(page)).toHaveValue("");
  await expect(status(page)).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Resolved" })).toBeVisible();
  await page.goBack();
  await expectFiltered();
});

test("F09-TC11 the automatic refresh keeps the filters and the text being typed", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const { tag, add, checkout } = await seed(member);
  const page = await open(browser, member, `/incidents?q=${tag}&status=open&severity=SEV1`);
  await expect(links(page, "Open")).toHaveText([checkout.title]);

  // A trailing space is typed text that the address never holds.
  await box(page).press("End");
  await box(page).press("Space");
  // Gone if the page is ever reloaded.
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await resolve(checkout.id);
  const added = await add("Payments down", { severity: "SEV1" });
  await add("Payments minor", { severity: "SEV3" });

  // Goes on typing until the change is on screen.
  await expect(async () => {
    await box(page).press("x");
    await box(page).press("Backspace");
    await expect(links(page, "Open")).toHaveText([added.title], { timeout: 50 });
  }).toPass({ ...LIVE, intervals: [50] });
  await expect(box(page)).toHaveValue(`${tag} `);
  await expect(box(page)).toBeFocused();
  await expect(status(page)).toHaveValue("open");
  await expect(severity(page)).toHaveValue("SEV1");
  await expect(page).toHaveURL(`/incidents?q=${tag}&status=open&severity=SEV1`);
  expect(await page.evaluate(() => "notReloaded" in window)).toBe(true);
});

test("a search that fails keeps the text and the results, and offers Retry", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const { tag, checkout, drill, emails } = await seed(member);
  const page = await open(browser, member, `/incidents?q=${tag}`);
  await page.evaluate(() => Object.assign(window, { notReloaded: true }));

  await page.context().setOffline(true);
  await box(page).fill(`checkout down ${tag}`);
  const error = page.getByRole("alert").filter({ hasText: "Could not reach the server." });
  await expect(error).toBeVisible();
  await expect(box(page)).toHaveValue(`checkout down ${tag}`);
  await expect(links(page, "Open")).toHaveText([drill.title, checkout.title]);
  await expect(links(page, "Resolved")).toHaveText([emails.title]);

  await page.context().setOffline(false);
  await error.getByRole("button", { name: "Retry" }).click();
  await expect(links(page, "Open")).toHaveText([checkout.title]);
  await expect(error).toHaveCount(0);
  await expect(box(page)).toBeFocused();
  expect(await page.evaluate(() => "notReloaded" in window)).toBe(true);
});

test("F09-TC08 an invalid value in the address is ignored by the page", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const { tag, checkout, drill, emails } = await seed(member);
  const page = await open(
    browser,
    member,
    `/incidents?q=${tag}&severity=SEV4&status=closed&practice=yes`,
  );

  await expect(links(page, "Open")).toHaveText([drill.title, checkout.title]);
  await expect(links(page, "Resolved")).toHaveText([emails.title]);
  for (const control of [status(page), severity(page), type(page)]) {
    await expect(control).toHaveValue("");
  }
  await expect(box(page)).toHaveValue(tag);
});

test("F09-TC14 a resolved incident is found by title, severity and type, practice badged", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const { tag, add, emails } = await seed(member);
  const drill = await add("Emails drill", { severity: "SEV2", isPractice: true });
  await resolve(drill.id);
  const page = await open(browser, member);

  await box(page).fill(`emails DRILL ${tag}`);
  await expect(links(page, "Resolved")).toHaveText([drill.title]);
  await box(page).fill(tag);
  await severity(page).selectOption("SEV2");
  await status(page).selectOption("resolved");
  await expect(links(page, "Resolved")).toHaveText([drill.title, emails.title]);
  // Excluded by the status filter, so not shown as empty.
  await expect(page.getByRole("heading", { name: "Open" })).toHaveCount(0);
  await type(page).selectOption({ label: "Practice" });

  await expect(links(page, "Resolved")).toHaveText([drill.title]);
  await expect(
    list(page, "Resolved").getByRole("row").filter({ hasText: drill.title }),
  ).toContainText("Practice");
  await expect(page.getByRole("status").filter({ hasText: /^1 incident$/ })).toBeVisible();
});

test("a search and filter used before the page's script is ready are applied", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const { tag, checkout } = await seed(member);
  const page = await open(browser, member);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/incidents", { waitUntil: "commit" });
  await box(page).fill(`checkout down ${tag}`);
  await severity(page).selectOption("SEV1");
  release();

  await expect(page).toHaveURL(`/incidents?q=checkout+down+${tag}&severity=SEV1`);
  await expect(links(page, "Open")).toHaveText([checkout.title]);
  await expect(box(page)).toHaveValue(`checkout down ${tag}`);
  await expect(severity(page)).toHaveValue("SEV1");
});

test("a search made after the session ended is there after signing in again", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const { tag, checkout } = await seed(member);
  const page = await open(browser, member, `/incidents?q=${tag}`);

  await getDb().session.deleteMany({ where: { userId: member.id } });
  await box(page).fill(`checkout down ${tag}`);
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await submitSignIn(page, member.email);

  await expect(page).toHaveURL(`/incidents?q=checkout+down+${tag}`);
  await expect(box(page)).toHaveValue(`checkout down ${tag}`);
  await expect(links(page, "Open")).toHaveText([checkout.title]);
});

test("F09 E2E-09 a viewer can search; signed out, the same requests give no data", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const { tag, checkout, drill } = await seed(member);
  const page = await open(browser, viewer);

  await box(page).fill(tag);
  await type(page).selectOption({ label: "Real" });
  await expect(links(page, "Open")).toHaveText([checkout.title]);
  await expect(page.getByRole("link", { name: drill.title })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Declare/ })).toHaveCount(0);

  const stranger = await newPerson(browser);
  const response = await stranger.request.get(`/api/incidents?q=${tag}`);
  expect(response.status()).toBe(401);
  expect(await response.text()).not.toContain("Checkout down");
  await stranger.goto(`/incidents?q=${tag}&severity=SEV1`);
  await expect(stranger).toHaveURL(
    `/sign-in?next=${encodeURIComponent(`/incidents?q=${tag}&severity=SEV1`)}`,
  );
  await expect(stranger.locator("body")).not.toContainText("Checkout down");
});
