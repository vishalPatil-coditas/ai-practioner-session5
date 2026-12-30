import { type Browser, expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import {
  createNamedUser,
  createTestIncident,
  postThroughComposer,
  statusUpdates,
} from "./helpers/incidents";
import { runJob } from "./helpers/job";
import { mailText, mailTo } from "./helpers/mail";
import { createTestUser, newPerson, signIn, submitSignIn } from "./helpers/users";

type NamedUser = Awaited<ReturnType<typeof createNamedUser>>;

async function personAt(browser: Browser, user: NamedUser, path: string): Promise<Page> {
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await page.goto(path);
  return page;
}

const toggle = (page: Page) => page.getByRole("checkbox", { name: "Email me status updates" });

const statusEmails = async (userId: string) =>
  (await getDb().user.findUniqueOrThrow({ where: { id: userId } })).statusEmails;

/** The emails an address has about one incident. Others' tests mail every subscriber too. */
const mailsAbout = async (address: string, title: string) =>
  (await mailTo(address)).filter((mail) => mail.Subject.includes(title));

const unsent = (incidentId: string) =>
  getDb().emailDelivery.count({ where: { incidentId, sentAt: null, cancelledAt: null } });

test("F06-TC05 the Account toggle is saved, and restored when a save fails", async ({
  browser,
}) => {
  for (const role of ["viewer", "member"] as const) {
    const user = await createNamedUser("Alex", role);
    const page = await personAt(browser, user, "/account");
    await expect(toggle(page)).toBeChecked();

    await toggle(page).uncheck();
    await expect.poll(() => statusEmails(user.id)).toBe(false);
    await page.reload();
    await expect(toggle(page)).not.toBeChecked();

    await page.route("**/api/me/preferences", (route) => route.abort());
    await toggle(page).check();
    await expect(page.getByText("Could not reach the server.")).toBeVisible();
    await expect(toggle(page)).not.toBeChecked();
    expect(await statusEmails(user.id)).toBe(false);

    await page.unroute("**/api/me/preferences");
    await page.getByRole("button", { name: "Retry" }).click();
    await expect.poll(() => statusEmails(user.id)).toBe(true);
    await expect(toggle(page)).toBeChecked();
    await page.reload();
    await expect(toggle(page)).toBeChecked();
  }
});

test("F06-TC05 the Account toggle takes no click that it could not save", async ({ browser }) => {
  const user = await createNamedUser("Alex", "viewer");
  const page = await personAt(browser, user, "/incidents");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/account", { waitUntil: "commit" });
  await expect(toggle(page)).toBeDisabled();
  release();
  await toggle(page).uncheck();
  await expect.poll(() => statusEmails(user.id)).toBe(false);
});

test("F06-TC16 E2E-08 an update is emailed to subscribers only", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const member = await createNamedUser("Mia");
  const subscriber = await createNamedUser("Sue", "viewer");
  const optedOut = await createNamedUser("Otto", "viewer");
  const { user: deactivated } = await createTestUser({ role: "viewer", state: "deactivated" });
  const title = `Refunds ${member.id.slice(-6)}`;
  const incident = await createTestIncident(member, { title, severity: "SEV2" });

  const settings = await personAt(browser, optedOut, "/account");
  await toggle(settings).uncheck();
  await expect.poll(() => statusEmails(optedOut.id)).toBe(false);

  const page = await personAt(browser, member, `/incidents/${incident.id}`);
  await expect(page.getByRole("button", { name: "Post and email subscribers" })).toBeVisible();
  const text = "Refunds are delayed; a fix is rolling out.";
  await postThroughComposer(page, text);
  const listed = statusUpdates(page).getByRole("listitem");
  await expect(listed).toContainText(member.name);
  await expect(listed.locator("time")).toHaveText(/^\d{2}:\d{2} · (just now|\d+ min ago)$/);

  await expect.poll(() => unsent(incident.id), { timeout: 60_000 }).toBe(0);
  await expect.poll(async () => (await mailsAbout(subscriber.email, title)).length).toBe(1);
  expect(await mailsAbout(optedOut.email, title)).toEqual([]);
  expect(await mailsAbout(deactivated.email, title)).toEqual([]);

  const [mail] = await mailsAbout(subscriber.email, title);
  expect(mail!.Subject).toBe(`[SEV2] ${title}: status update`);
  const body = await mailText(mail!.ID);
  expect(body).toContain(text);
  expect(body).toContain(`Turn status emails off: ${baseURL}/account`);
  const link = `${baseURL}/incidents/${incident.id}`;
  expect(body).toContain(`Open the incident: ${link}`);

  // The link opens the incident, by way of sign-in.
  const reader = await newPerson(browser);
  await reader.goto(link);
  await submitSignIn(reader, subscriber.email);
  await expect(reader).toHaveURL(link);
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText(title);

  await reader.goto("/status");
  const card = reader.getByRole("article").filter({ hasText: title });
  await expect(card).toContainText("SEV2");
  await expect(card).toContainText(text);
});

test("F06-TC17 E2E-13 a practice incident's update sends no email", async ({ browser }) => {
  test.setTimeout(120_000);
  const member = await createNamedUser("Mia");
  const subscriber = await createNamedUser("Sue", "viewer");
  const title = `Rehearsal ${member.id.slice(-6)}`;
  const incident = await createTestIncident(member, { title, isPractice: true });

  const page = await personAt(browser, member, `/incidents/${incident.id}`);
  await expect(page.getByRole("button", { name: "Post (no email: practice)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Post and email subscribers" })).toHaveCount(0);
  await postThroughComposer(page, "Pretend rollback in progress.");
  await runJob();

  expect(await getDb().emailDelivery.count({ where: { incidentId: incident.id } })).toBe(0);
  expect(await mailsAbout(subscriber.email, title)).toEqual([]);
});
