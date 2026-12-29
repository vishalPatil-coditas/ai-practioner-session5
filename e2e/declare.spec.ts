import { expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import {
  changeSeverity,
  createNamedUser,
  createTestIncident,
  declareIncident,
  roles,
  severityOnScreen,
  timeline,
} from "./helpers/incidents";
import { newPerson, signIn } from "./helpers/users";

const NO_OWNER = "No communications owner yet.";

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("F02-TC26 E2E-04 declare and organise", async ({ browser, isMobile }) => {
  const declarer = await createNamedUser("Dana");
  const owner = await createNamedUser("Omar");
  const nextLead = await createNamedUser("Lena");
  const page = await newPerson(browser);
  await signIn(page, declarer.email);
  // The phone run is on a phone: the links are behind Menu and declaring is not.
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible({ visible: isMobile });

  const title = `Payments are timing out ${declarer.id.slice(-6)}`;
  await declareIncident(page, { title, severity: "SEV3" });
  expect(await overflow(page)).toBe(0);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(severityOnScreen(page)).toContainText("SEV3");
  await expect(roles(page).getByLabel("Lead")).toHaveValue(declarer.id);
  await expect(roles(page).getByText(NO_OWNER)).toBeVisible();

  await roles(page).getByLabel("Communications owner").selectOption(owner.id);
  await expect(roles(page).getByText(NO_OWNER)).toBeHidden();
  await expect(timeline(page)).toHaveCount(2);

  await roles(page).getByLabel("Lead").selectOption(nextLead.id);
  await expect(timeline(page)).toHaveCount(3);

  await changeSeverity(page, "SEV1");
  await expect(severityOnScreen(page)).toContainText("SEV1");
  await expect(timeline(page)).toContainText([
    "Severity changed from SEV3 to SEV1",
    `Lead changed from ${declarer.name} to ${nextLead.name}`,
    `Communications owner changed from unfilled to ${owner.name}`,
    "Incident declared as SEV3",
  ]);
  for (const entry of await timeline(page).all()) {
    await expect(entry).toContainText(declarer.name);
    await expect(entry.locator("time")).toHaveText(/^\d{2}:\d{2} · (just now|\d+ min ago)$/);
  }

  await page.reload();
  await expect(roles(page).getByLabel("Lead")).toHaveValue(nextLead.id);
  await expect(roles(page).getByLabel("Communications owner")).toHaveValue(owner.id);
  expect(await overflow(page)).toBe(0);
  await page.goto("/incidents");
  await expect(page.getByRole("row").filter({ hasText: title })).toContainText(nextLead.name);
  expect(await overflow(page)).toBe(0);
});

test("F02-TC08 an unfilled communications owner is called out until assigned", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  const page = await newPerson(browser);
  await signIn(page, member.email);
  await page.goto(`/incidents/${incident.id}`);
  const picker = roles(page).getByLabel("Communications owner");
  await expect(roles(page).getByText(NO_OWNER)).toBeVisible();

  await picker.selectOption(member.id);
  await expect(roles(page).getByText(NO_OWNER)).toBeHidden();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await picker.selectOption("");
  await expect(roles(page).getByText(NO_OWNER)).toBeVisible();
});

test("F02-TC09 a severity change saves only when confirmed", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  const page = await newPerson(browser);
  await signIn(page, member.email);
  await page.goto(`/incidents/${incident.id}`);

  await page.getByRole("button", { name: "Change severity" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("SEV1 and SEV2 need a status update every 30 minutes.");
  await dialog.getByLabel("New severity").selectOption("SEV1");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Change severity" })).toBeFocused();
  await expect(severityOnScreen(page)).toContainText("SEV3");
  const unchanged = await getDb().incident.findUniqueOrThrow({ where: { id: incident.id } });
  expect(unchanged).toMatchObject({ severity: "SEV3", revision: 1 });

  await changeSeverity(page, "SEV1");
  await expect(severityOnScreen(page)).toContainText("SEV1");
  await expect(page.getByRole("banner")).toBeVisible();
});

test("shows the newer value when someone else saved first, and offers Retry after a failure", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const other = await createNamedUser("Theo");
  const incident = await createTestIncident(member);
  const page = await newPerson(browser);
  await signIn(page, member.email);
  await page.goto(`/incidents/${incident.id}`);
  const lead = roles(page).getByLabel("Lead");
  await expect(lead).toHaveValue(member.id);
  await lead.focus();
  // Someone else's saves, behind the open page's back.
  await getDb().incident.update({
    where: { id: incident.id },
    data: { leadId: other.id, leadVersion: 2, severity: "SEV2", severityVersion: 2 },
  });

  await lead.selectOption(member.id);
  await expect(roles(page)).toContainText(
    `Someone else changed this to ${other.name}. You chose ${member.name}.`,
  );
  await expect(lead).toHaveValue(other.id);
  await roles(page).getByRole("button", { name: "Keep theirs" }).click();

  await page.getByRole("button", { name: "Change severity" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByLabel("New severity")).toHaveValue("SEV2");

  await dialog.getByLabel("New severity").selectOption("SEV1");
  await getDb().incident.update({
    where: { id: incident.id },
    data: { severity: "SEV3", severityVersion: 3 },
  });
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
  await expect(roles(page)).toContainText("Someone else changed this to SEV3. You chose SEV1.");
  await roles(page).getByRole("button", { name: "Use mine" }).click();
  await expect(severityOnScreen(page)).toContainText("SEV1");

  const url = `**/api/incidents/${incident.id}`;
  await page.route(url, (route) => route.abort());
  await lead.selectOption(member.id);
  const alert = roles(page).getByRole("alert").filter({ hasText: /\w/ });
  await expect(alert).toContainText(`Could not save ${member.name}. Could not reach the server.`);
  await expect(lead).toHaveValue(other.id);
  await page.unroute(url);
  await roles(page).getByRole("button", { name: "Retry" }).click();
  await expect(timeline(page).first()).toContainText(`to ${member.name}`);
  await expect(lead).toHaveValue(member.id);
  await expect(alert).toBeHidden();
});

test("F02-TC16 a practice incident carries the badge on its page and in the list", async ({
  browser,
}) => {
  const member = await createNamedUser("Priya");
  const page = await newPerson(browser);
  await signIn(page, member.email);

  const title = `Fire drill ${member.id.slice(-6)}`;
  await declareIncident(page, { title, severity: "SEV2", practice: true });
  await expect(page.getByRole("main").getByText("Practice", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Incidents", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: title });
  await expect(row.getByText("Practice", { exact: true })).toBeVisible();

  const resolved = await createTestIncident(member, { title: `Old ${title}`, isPractice: true });
  await getDb().incident.update({
    where: { id: resolved.id },
    data: { status: "resolved", resolvedAt: new Date() },
  });
  await page.reload();
  await expect(
    page
      .getByRole("table", { name: "Resolved incidents" })
      .getByRole("row")
      .filter({ hasText: `Old ${title}` })
      .getByText("Practice", { exact: true }),
  ).toBeVisible();
});

test("the declare form points at what is missing, and declares once on a double click", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const page = await newPerson(browser);
  await signIn(page, member.email);
  await page.goto("/incidents/new");
  await expect(page.getByLabel("Lead")).toHaveValue(member.id);
  await expect(page.getByLabel("Severity")).toHaveValue("");

  await page.getByLabel("Title").fill("Search is slow");
  await page.getByRole("button", { name: "Declare incident" }).click();
  await expect(page.getByText("Choose a severity.")).toBeVisible();
  await expect(page.getByLabel("Severity")).toBeFocused();
  await expect(page.getByLabel("Title")).toHaveValue("Search is slow");
  await expect(page).toHaveURL("/incidents/new");

  await page.getByLabel("Severity").selectOption("SEV2");
  await page.getByRole("button", { name: "Declare incident" }).dblclick();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Search is slow");
  expect(await getDb().incident.count({ where: { leadId: member.id } })).toBe(1);
});

test("F02-TC20 a viewer reads incidents with no controls", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const incident = await createTestIncident(member, { title: `Read only ${viewer.id.slice(-6)}` });
  const page = await newPerson(browser);
  await signIn(page, viewer.email);

  await page.goto("/incidents");
  await expect(page.getByRole("link", { name: "Declare incident" })).toHaveCount(0);
  await page.getByRole("link", { name: incident.title }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(incident.title);
  await expect(roles(page)).toContainText(member.name);
  await expect(roles(page).getByText(NO_OWNER)).toBeVisible();
  await expect(timeline(page)).toContainText(["Incident declared as SEV3"]);
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("combobox")).toHaveCount(0);

  await page.goto("/incidents/new");
  await expect(page).toHaveURL("/status");

  const response = await page.goto("/incidents/unknown");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Incident not found");
});
