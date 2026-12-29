// There is no composer yet, so updates are posted through the API.
import { type Browser, expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import { createNamedUser, createTestIncident } from "./helpers/incidents";
import { newPerson, signIn } from "./helpers/users";

/** The longest a change may take to show up (NFR-01). */
const LIVE = { timeout: 30_000 };
const OVERDUE_API = "**/api/me/overdue-updates";

type NamedUser = Awaited<ReturnType<typeof createNamedUser>>;

async function personAt(browser: Browser, user: NamedUser, path: string): Promise<Page> {
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await page.goto(path);
  return page;
}

/** A write to the API as the person signed in on `page`. */
async function post(page: Page, path: string, data: object = {}) {
  const origin = new URL(page.url()).origin;
  const response = await page.request.post(path, { data, headers: { origin } });
  expect(response.ok()).toBe(true);
}

const postUpdate = (page: Page, incidentId: string, body: string) =>
  post(page, `/api/incidents/${incidentId}/status-updates`, { body });

const card = (page: Page, title: string) => page.getByRole("article").filter({ hasText: title });

const region = (page: Page, name: string) => page.getByRole("region", { name });

/** Marks the document, to tell later that it was not loaded again. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { sameDocument: true }));
const marked = (page: Page) => page.evaluate(() => "sameDocument" in window);

test("F05-TC09 E2E-08 a viewer reads the status page", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const tag = member.id.slice(-6);
  const real = await createTestIncident(member, { title: `Checkout ${tag}`, severity: "SEV2" });
  const drill = await createTestIncident(member, { title: `Drill ${tag}`, isPractice: true });
  const over = await createTestIncident(member, { title: `Emails ${tag}` });
  const author = await personAt(browser, member, "/status");
  await postUpdate(author, real.id, "First look.");
  const address = "https://example.com/runbook";
  const unbroken = "x".repeat(120);
  await postUpdate(author, real.id, `Rolling back, see ${address}.\n${unbroken}`);
  await postUpdate(author, over.id, "Delivered normally again.");
  await post(author, `/api/incidents/${over.id}/resolve`);

  const page = await personAt(browser, viewer, "/status");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Status");

  const latest = card(page, real.title);
  await expect(region(page, "Open")).toContainText(real.title);
  await expect(latest).toContainText("SEV2");
  await expect(latest).toContainText("Open");
  await expect(latest).toContainText("Rolling back, see");
  await expect(latest).not.toContainText("First look.");
  await expect(latest.locator("time")).toHaveText(/^\d{2}:\d{2} · (just now|\d+ min ago)$/);
  await expect(latest).not.toContainText("Practice");
  const link = latest.getByRole("link", { name: address });
  await expect(link).toHaveAttribute("href", address);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");

  await expect(card(page, drill.title)).toContainText("SEV3");
  await expect(card(page, drill.title)).toContainText("Practice");
  await expect(card(page, drill.title)).toContainText("No status update yet");

  const resolved = region(page, "Resolved in the last 7 days");
  await expect(resolved).toContainText(over.title);
  await expect(resolved).toContainText("Delivered normally again.");
  await expect(card(page, over.title)).toContainText("Resolved");
  await expect(region(page, "Open")).not.toContainText(over.title);

  await expect(page.locator("main").locator("input, textarea, select, button")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: real.title }).click();
  await expect(page).toHaveURL(`/incidents/${real.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(real.title);
});

test("F05-TC10 an open status page shows a new update, then says it is not updating", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const incident = await createTestIncident(member, { title: `Search ${member.id.slice(-6)}` });
  const author = await personAt(browser, member, "/status");
  const page = await personAt(browser, viewer, "/status");
  await expect(card(page, incident.title)).toContainText("No status update yet");
  await expect(page.getByText("Live · updated just now")).toBeVisible();
  await mark(page);

  await postUpdate(author, incident.id, "A fix is being rolled out.");
  await expect(card(page, incident.title)).toContainText("A fix is being rolled out.", LIVE);
  expect(await marked(page)).toBe(true);

  await page.route("**/revision", (route) => route.abort());
  await expect(page.getByText(/^Not updating\. Last updated \d{2}:\d{2}$/)).toBeVisible(LIVE);
  await expect(page.getByText(/^Not updating · last updated \d{2}:\d{2}$/)).toBeVisible();
  await expect(card(page, incident.title)).toContainText("A fix is being rolled out.");
});

/** A major incident whose first update is already overdue. */
async function overdueIncident(
  lead: NamedUser,
  title: string,
  severity: "SEV1" | "SEV2",
  commsOwnerId?: string,
) {
  const incident = await createTestIncident(lead, { title, severity });
  return getDb().incident.update({
    where: { id: incident.id },
    data: { majorSince: new Date(Date.now() - 30 * 60 * 1000), commsOwnerId },
  });
}

const prompts = (page: Page) =>
  page.locator("main p").filter({ hasText: /^Status update overdue on/ });

/** Goes to a screen and waits until it has been told what is overdue. */
async function visit(page: Page, path: string) {
  const answered = page.waitForResponse(OVERDUE_API);
  await page.goto(path);
  await answered;
}

test("F05-TC17 E2E-12 the overdue prompt reaches the lead and communications owner only", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const lead = await createNamedUser("Lena");
  const owner = await createNamedUser("Omar");
  const other = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const tag = lead.id.slice(-6);
  // Declared first, so that only its severity can put it at the top.
  const sev1 = await overdueIncident(lead, `Payments ${tag}`, "SEV1", owner.id);
  const sev2 = await overdueIncident(lead, `Logins ${tag}`, "SEV2");
  // A viewer may still be named in a role.
  const named = await overdueIncident(lead, `Reports ${tag}`, "SEV1");
  await getDb().incident.update({
    where: { id: named.id },
    data: { leadId: viewer.id },
  });
  const line = (title: string) => `Status update overdue on “${title}”. Post an update`;

  const leadPage = await personAt(browser, lead, "/incidents");
  const screens = ["/incidents", "/status", "/account", "/incidents/new", `/incidents/${sev2.id}`];
  for (const path of screens) {
    await visit(leadPage, path);
    await expect(prompts(leadPage)).toHaveText([line(sev1.title), line(sev2.title)]);
  }

  const ownerPage = await personAt(browser, owner, "/incidents");
  await expect(prompts(ownerPage)).toHaveText([line(sev1.title)]);

  const otherPage = await personAt(browser, other, "/account");
  for (const path of screens) {
    await visit(otherPage, path);
    await expect(prompts(otherPage)).toHaveCount(0);
  }
  const viewerPage = await personAt(browser, viewer, "/status");
  for (const path of ["/status", "/incidents", `/incidents/${named.id}`]) {
    await viewerPage.goto(path);
    await expect(viewerPage.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(prompts(viewerPage)).toHaveCount(0);
  }

  // The prompt opens the incident, and also works when already there.
  await visit(leadPage, "/status");
  const follow = (title: string) =>
    prompts(leadPage).filter({ hasText: title }).getByRole("link", { name: "Post an update" });
  await expect(follow(sev1.title)).toHaveAttribute("href", `/incidents/${sev1.id}#post-update`);
  await follow(sev1.title).click();
  await expect(leadPage).toHaveURL(`/incidents/${sev1.id}#post-update`);
  await expect(leadPage.getByRole("heading", { level: 1 })).toHaveText(sev1.title);

  await leadPage.goto(`/incidents/${sev1.id}`);
  await mark(leadPage);
  await leadPage.evaluate(() => {
    let jumps = 0;
    window.addEventListener("hashchange", () => (document.body.dataset.jumps = String(++jumps)));
  });
  await follow(sev1.title).click();
  await expect(leadPage).toHaveURL(`/incidents/${sev1.id}#post-update`);
  // Asked for again, the page hears of it again.
  await follow(sev1.title).click();
  await expect(leadPage.locator("body")).toHaveAttribute("data-jumps", "2");
  expect(await marked(leadPage)).toBe(true);

  // Back from another screen shows the incident again.
  const heading = leadPage.getByRole("heading", { level: 1 });
  await leadPage.getByRole("link", { name: "Status", exact: true }).click();
  await expect(heading).toHaveText("Status");
  await leadPage.goBack();
  await expect(leadPage).toHaveURL(`/incidents/${sev1.id}#post-update`);
  await expect(heading).toHaveText(sev1.title);
  // The second time added no history entry.
  await leadPage.goBack();
  await expect(leadPage).toHaveURL(`/incidents/${sev1.id}`);

  // Posting clears it: at once for a page that refreshes, within the next check elsewhere.
  await postUpdate(leadPage, sev1.id, "Rolled back; payments are recovering.");
  await expect(prompts(leadPage)).toHaveText([line(sev2.title)], LIVE);
  await expect(prompts(ownerPage)).toHaveCount(0, LIVE);

  await post(leadPage, `/api/incidents/${sev2.id}/resolve`);
  await expect(prompts(leadPage)).toHaveCount(0, LIVE);
});

test("F05-TC17 a page that refreshes after a post asks again at once", async ({ browser }) => {
  const lead = await createNamedUser("Lena");
  const incident = await overdueIncident(lead, `Uploads ${lead.id.slice(-6)}`, "SEV1");
  const page = await newPerson(browser);
  await page.clock.install();
  await signIn(page, lead.email);
  await page.goto(`/incidents/${incident.id}`);
  await expect(prompts(page)).toHaveCount(1);
  // The installed clock runs on until paused. Paused, no 10 second check can clear the prompt.
  await page.clock.pauseAt(Date.now() + 1000);

  await postUpdate(page, incident.id, "Uploads are working again.");
  // Makes the incident page check its revision now, as it does when a connection returns.
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(prompts(page)).toHaveCount(0);
});

test("F05-TC17 an answer that cannot be read does not stop the checks", async ({ browser }) => {
  const lead = await createNamedUser("Lena");
  const incident = await overdueIncident(lead, `Exports ${lead.id.slice(-6)}`, "SEV1");
  const page = await newPerson(browser);
  await signIn(page, lead.email);
  // Leaves no check running from the screen that sign-in opened.
  await page.goto("about:blank");
  // What a captive portal or a proxy might answer.
  await page.route(OVERDUE_API, (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Sign in to the network</p>" }),
  );
  await visit(page, `/incidents/${incident.id}`);
  await page.unroute(OVERDUE_API);
  await expect(prompts(page)).toHaveCount(1, LIVE);
});
