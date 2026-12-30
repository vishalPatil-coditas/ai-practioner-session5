import { expect, type Page, test } from "@playwright/test";
import { createInviteToken } from "@/server/auth/links";
import { getDb } from "@/server/db";
import {
  changeSeverity,
  createNamedUser,
  createTestIncident,
  severityOnScreen,
  timeline,
} from "./helpers/incidents";
import { linkFromMail } from "./helpers/mail";
import {
  createTestUser,
  newPerson,
  signIn,
  submitSignIn,
  TEST_PASSWORD,
  uniqueEmail,
} from "./helpers/users";

const NEW_PASSWORD = "a brand new password";

async function invite(page: Page, email: string, role: "Member" | "Viewer") {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Role", { exact: true }).selectOption(role);
  await page.getByRole("button", { name: "Send invite", exact: true }).click();
}

const userRow = (page: Page, email: string) => page.getByRole("row").filter({ hasText: email });

test("F01-TC29 E2E-01 invite to first sign-in", async ({ browser }) => {
  const { user: admin } = await createTestUser({ role: "admin" });
  const adminPage = await newPerson(browser);
  await signIn(adminPage, admin.email);
  await adminPage.getByRole("link", { name: "Users" }).click();

  for (const [role, landing] of [
    ["Member", "Incidents"],
    ["Viewer", "Status"],
  ] as const) {
    const email = uniqueEmail(role.toLowerCase());
    await invite(adminPage, email, role);
    await expect(userRow(adminPage, email)).toContainText("Invited");
    await expect(userRow(adminPage, email)).toContainText("Not joined yet");

    const page = await newPerson(browser);
    const link = await linkFromMail(email);
    await page.goto(link);
    await page.getByLabel("Your name").fill(`New ${role}`);
    await page.getByLabel("New password").fill("too short");
    await page.getByRole("button", { name: "Set password" }).click();
    await expect(page.getByText("Use at least 12 characters.")).toBeVisible();
    await expect(page.getByLabel("New password")).toBeFocused();
    await expect(page.getByLabel("Your name")).toHaveValue(`New ${role}`);

    await page.getByLabel("New password").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "Set password" }).click();
    await page.getByRole("link", { name: "Go to sign in" }).click();
    await submitSignIn(page, email, NEW_PASSWORD);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(landing);

    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link no longer works");
  }

  await adminPage.reload();
  await expect(adminPage.getByRole("row").filter({ hasText: "New Member" })).toContainText(
    "Active",
  );
});

test("F01-TC30 E2E-02 lost password and failed sign-ins", async ({ browser }) => {
  const { user } = await createTestUser();
  const page = await newPerson(browser);
  await page.goto("/sign-in");
  // Next.js adds an empty alert of its own to every page.
  const alert = page.getByRole("alert").filter({ hasText: /\w/ });
  for (const email of [user.email, uniqueEmail()]) {
    await submitSignIn(page, email, "wrong password");
    await expect(alert).toHaveText("Email or password is incorrect.");
  }

  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reset password");
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(
    page.getByText("If that account exists, a reset link has been emailed."),
  ).toBeVisible();

  const link = await linkFromMail(user.email);
  const response = await page.goto(link);
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.getByLabel("Your name")).toHaveCount(0);
  await page.getByLabel("New password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Password set");
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link no longer works");
  await signIn(page, user.email, NEW_PASSWORD);

  const guesser = await newPerson(browser);
  await guesser.goto("/sign-in");
  const guesserAlert = guesser.getByRole("alert").filter({ hasText: /\w/ });
  for (let i = 0; i < 5; i++) {
    const answered = guesser.waitForResponse("**/api/auth/sign-in/email");
    await submitSignIn(guesser, user.email, "wrong password");
    expect((await answered).status()).toBe(401);
    await expect(guesserAlert).toHaveText("Email or password is incorrect.");
  }
  await submitSignIn(guesser, user.email, NEW_PASSWORD);
  await expect(guesserAlert).toContainText("Too many attempts");
});

test("F01-TC31 F02-TC28 E2E-03 access removed during a session", async ({ browser }) => {
  const { user: admin } = await createTestUser({ role: "admin" });
  const second = await createNamedUser("Sam");
  const incident = await createTestIncident(second);
  const incidentPath = `/incidents/${incident.id}`;
  const adminPage = await newPerson(browser);
  const secondPage = await newPerson(browser);
  await signIn(adminPage, admin.email);
  await signIn(secondPage, second.email);

  await secondPage.goto(incidentPath);
  await changeSeverity(secondPage, "SEV2");
  await expect(severityOnScreen(secondPage)).toContainText("SEV2");

  await adminPage.goto("/users");
  await userRow(adminPage, second.email).getByRole("button", { name: "Deactivate" }).click();
  await adminPage.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(userRow(adminPage, second.email)).toContainText("Deactivated");
  await expect(userRow(adminPage, second.email)).toContainText(second.name);

  await secondPage.getByRole("button", { name: "Change severity" }).click();
  const dialog = secondPage.getByRole("alertdialog");
  await dialog.getByLabel("New severity").selectOption("SEV1");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(secondPage).toHaveURL(`/sign-in?next=${encodeURIComponent(incidentPath)}`);
  const saved = await getDb().incident.findUniqueOrThrow({ where: { id: incident.id } });
  // Revision 3 is the deactivation reaching the lead's incident; the refused save left no trace.
  expect(saved).toMatchObject({ severity: "SEV2", severityVersion: 2, revision: 3 });
  await submitSignIn(secondPage, second.email);
  await expect(secondPage.getByText("Email or password is incorrect.")).toBeVisible();

  await adminPage.goto(incidentPath);
  await expect(timeline(adminPage).first()).toContainText("Severity changed from SEV3 to SEV2");
  await expect(timeline(adminPage).first()).toContainText(second.name);
});

test("F01-TC21 signed-out visitors get the sign-in page and return after it", async ({
  browser,
}) => {
  const { user } = await createTestUser({ role: "admin" });
  const page = await newPerson(browser);
  for (const path of ["/incidents", "/status", "/users", "/account"]) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(await response.text()).not.toContain(user.email);

    await page.goto(path);
    await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(path)}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
  }
  await page.goto("/users");
  await submitSignIn(page, user.email);
  await expect(page).toHaveURL("/users");
});

test("a form sent before the page's script is ready keeps the password out of the address", async ({
  browser,
}) => {
  const page = await newPerson(browser, { javaScriptEnabled: false });
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(uniqueEmail());
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  // The button waits for the script, and Enter goes through the button.
  await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
  await page.getByLabel("Password").press("Enter");

  // A form that is sent all the same carries its fields in the body, not the address.
  const sent = page.waitForRequest((request) => request.isNavigationRequest());
  await page.locator("form").evaluate((form: HTMLFormElement) => form.submit());
  expect((await sent).method()).toBe("POST");
  await page.waitForLoadState();
  expect(page.url()).not.toContain("password");
});

/** Opens `path` with the page's script held back, and returns what lets it through. */
async function withoutScript(page: Page, path: string): Promise<() => void> {
  const held = Promise.withResolvers<void>();
  await page.route("**/_next/static/**/*.js", async (route) => {
    await held.promise;
    await route.continue();
  });
  await page.goto(path, { waitUntil: "commit" });
  return () => held.resolve();
}

test("sign in waits for the page's script and keeps what was typed", async ({ browser }) => {
  const { user } = await createTestUser();
  const page = await newPerson(browser);
  const release = await withoutScript(page, "/sign-in");
  const button = page.getByRole("button", { name: "Sign in" });

  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await expect(button).toBeDisabled();
  release();
  await button.click();
  await expect(page).toHaveURL("/incidents");
});

test("the reset and set password forms wait for the script and keep what was typed", async ({
  browser,
}) => {
  const { user } = await createTestUser();
  const page = await newPerson(browser);
  let release = await withoutScript(page, "/forgot-password");
  let button = page.getByRole("button", { name: "Email me a link" });
  await page.getByLabel("Email").fill(user.email);
  await expect(button).toBeDisabled();
  release();
  await button.click();
  await expect(
    page.getByText("If that account exists, a reset link has been emailed."),
  ).toBeVisible();

  const { user: invited } = await createTestUser({ state: "invited" });
  const token = await createInviteToken(getDb(), invited.id);
  const invitee = await newPerson(browser);
  release = await withoutScript(invitee, `/set-password?token=${token}`);
  button = invitee.getByRole("button", { name: "Set password" });
  await invitee.getByLabel("Your name").fill("Typed Early");
  await invitee.getByLabel("New password").fill(NEW_PASSWORD);
  await expect(button).toBeDisabled();
  release();
  await button.click();
  await expect(invitee.getByRole("heading", { level: 1 })).toHaveText("Password set");
  const saved = await getDb().user.findUniqueOrThrow({ where: { id: invited.id } });
  expect(saved.name).toBe("Typed Early");
});

test("declaring waits for the page's script and keeps every choice", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const lead = await createNamedUser("Lena");
  const page = await newPerson(browser);
  await signIn(page, member.email);
  const release = await withoutScript(page, "/incidents/new");
  const button = page.getByRole("button", { name: "Declare incident" });
  const title = `Typed early ${member.id.slice(-6)}`;

  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Severity").selectOption("SEV2");
  await page.getByLabel("Lead").selectOption(lead.id);
  await page.getByLabel("Practice incident").check();
  await expect(button).toBeDisabled();
  release();
  await button.click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  const declared = await getDb().incident.findFirstOrThrow({ where: { title } });
  expect(declared).toMatchObject({ severity: "SEV2", leadId: lead.id, isPractice: true });
});

test("F01-TC32 an admin manages users on a phone", async ({ browser }) => {
  const { user: admin } = await createTestUser({ role: "admin" });
  const page = await newPerson(browser, { viewport: { width: 375, height: 740 } });
  await signIn(page, admin.email);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Users" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Users");

  const own = userRow(page, admin.email);
  await expect(own).toContainText("You");
  await expect(own.getByRole("button")).toHaveCount(0);
  await expect(own.getByRole("combobox")).toHaveCount(0);

  const email = uniqueEmail();
  await invite(page, email, "Member");
  const row = userRow(page, email);
  await expect(row).toContainText("Invited");
  await invite(page, email, "Member");
  await expect(page.getByText("This address already has an account.")).toBeVisible();

  const first = await linkFromMail(email);
  await row.getByRole("button", { name: "Resend invite" }).click();
  await expect(page.getByText(`Invite sent to ${email}`)).toBeVisible();
  expect(await linkFromMail(email, 2)).not.toBe(first);

  await row.getByRole("combobox").selectOption("Viewer");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(row.getByRole("combobox")).toHaveValue("viewer");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  await row.getByRole("button", { name: "Deactivate" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(row).toContainText("Invited");
  await row.getByRole("button", { name: "Deactivate" }).click();
  await dialog.getByRole("button", { name: "Deactivate" }).click();
  await expect(row).toContainText("Deactivated");
  await expect(row.getByRole("button")).toHaveCount(0);
});

test("F01-TC33 a viewer has no user management and can sign out", async ({ browser }) => {
  const { user } = await createTestUser({ role: "viewer" });
  const page = await newPerson(browser);
  await signIn(page, user.email, TEST_PASSWORD);
  await expect(page).toHaveURL("/status");
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
  await page.goto("/users");
  await expect(page).toHaveURL("/status");

  await page.getByRole("link", { name: "Account" }).click();
  await expect(page.getByText(user.email)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/status");
  await expect(page).toHaveURL(/\/sign-in/);
});
