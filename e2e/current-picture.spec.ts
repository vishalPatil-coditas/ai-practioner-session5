import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import { addAction } from "@/server/incidents/actions";
import { addAttempt } from "@/server/incidents/attempts";
import { changeImpact, changeUnderstanding } from "@/server/incidents/picture";
import { resolveTestIncident } from "../tests/helpers/incidents";
import { createNamedUser, createTestIncident, roles, timeline } from "./helpers/incidents";
import { createTestUser, newPerson, signIn, submitSignIn } from "./helpers/users";

/** The longest a change may take to show up (NFR-01). */
const LIVE = { timeout: 30_000 };
const WARNING = "Do not paste passwords, keys or customer data.";
const STAMP = /\d{2}:\d{2} · (just now|\d+ min ago)/;

type NamedUser = Awaited<ReturnType<typeof createNamedUser>>;

/** A page of their own for one person, signed in, at `path` and taken over by its script. */
async function open(browser: Browser, user: NamedUser, path: string): Promise<Page> {
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await page.goto(path);
  // The browser writes the times, so seeing one means the script is running.
  if (path !== "/incidents/new") await expect(page.locator("main time").first()).toHaveText(/\d/);
  return page;
}

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const impact = (page: Page) => region(page, "Impact");
const understanding = (page: Page) => region(page, "Current understanding");
const actions = (page: Page) => region(page, "Actions");
const attempts = (page: Page) => region(page, "Attempted fixes");
const textbox = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

async function saveText(page: Page, label: "Impact" | "Current understanding", text: string) {
  await press(page, `Edit ${label.toLowerCase()}`);
  await textbox(page, label).fill(text);
  await press(page, "Save");
  await expect(textbox(page, label)).toHaveCount(0);
}

/** An open incident with impact, understanding, a fix and two actions, one of them done. */
async function filledIncident(author: NamedUser, owner: NamedUser) {
  const incident = await createTestIncident(author);
  const { id } = incident;
  await changeImpact(author, id, { impact: "Checkout fails for some", version: 1 });
  await changeUnderstanding(author, id, { understanding: "Pool exhausted", version: 1 });
  await addAttempt(author, id, { description: "Restarted payments", outcome: "did_not_work" });
  const rollBack = await addAction(author, id, {
    description: "Roll back the deploy",
    ownerId: owner.id,
  });
  const tell = await addAction(author, id, { description: "Tell support", ownerId: author.id });
  await getDb().action.update({ where: { id: tell.id }, data: { status: "done" } });
  return { ...incident, rollBack };
}

test("F04-TC19 viewers and resolved incidents have no controls", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const filled = await filledIncident(member, member);
  const empty = await createTestIncident(member);
  const emptyResolved = await createTestIncident(member);
  await resolveTestIncident(emptyResolved.id);
  const filledResolved = await filledIncident(member, member);
  await resolveTestIncident(filledResolved.id);

  for (const [user, full, bare] of [
    [viewer, filled, empty],
    [member, filledResolved, emptyResolved],
  ] as const) {
    const page = await open(browser, user, `/incidents/${full.id}`);
    const main = page.getByRole("main");
    const noControls = async () => {
      await expect(main.locator("form")).toHaveCount(0);
      await expect(main.getByRole("textbox")).toHaveCount(0);
      await expect(main.getByRole("combobox")).toHaveCount(0);
      await expect(main.getByRole("button", { name: /^(Edit|Add)/ })).toHaveCount(0);
    };
    await noControls();
    await expect(impact(page)).toContainText("Checkout fails for some");
    await expect(understanding(page)).toContainText("Pool exhausted");
    await expect(attempts(page)).toContainText("Outcome: Did not work");
    await expect(actions(page)).toContainText("Status: To do");

    await page.goto(`/incidents/${bare.id}`);
    await noControls();
    await expect(impact(page)).toContainText("No impact recorded yet.");
    await expect(understanding(page)).toContainText("No understanding recorded yet.");
    await expect(actions(page).getByText("None recorded")).toBeVisible();
    await expect(attempts(page).getByText("None recorded")).toBeVisible();
  }
});

test("F04-TC20 E2E-05 record the investigation", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const owner = await createNamedUser("Omar");
  const incident = await createTestIncident(member);
  const page = await open(browser, member, `/incidents/${incident.id}`);
  await expect(actions(page)).toContainText("No actions yet. Add one and give it an owner.");
  await expect(attempts(page)).toContainText("Nothing tried yet. Record the first attempt.");

  await saveText(page, "Impact", "A third of checkouts fail");
  await expect(impact(page)).toContainText("A third of checkouts fail");
  await saveText(page, "Current understanding", "The pool is exhausted");
  await expect(understanding(page)).toContainText("The pool is exhausted");

  await expect(page.getByLabel("Outcome", { exact: true })).toHaveValue("unknown");
  await textbox(page, "What was tried").fill("Restarted payments");
  await press(page, "Add fix");
  const attempt = attempts(page).getByRole("listitem");
  await expect(attempt).toContainText("Restarted payments");
  await expect(attempt).toContainText(member.name);
  await expect(attempt.locator("time")).toHaveText(STAMP);
  await expect(textbox(page, "What was tried")).toHaveValue("");
  const outcome = page.getByLabel("Outcome of: Restarted payments");
  await outcome.selectOption("worked");
  await expect(timeline(page).first()).toContainText(
    "Outcome of Restarted payments: Unknown to Worked",
  );
  await expect(outcome).toHaveValue("worked");

  await textbox(page, "New action").fill("Roll back the deploy");
  await press(page, "Add action");
  await expect(actions(page).getByText("Choose an active member.")).toBeVisible();
  await expect(page.getByLabel("Owner", { exact: true })).toBeFocused();
  await expect(textbox(page, "New action")).toHaveValue("Roll back the deploy");
  await page.getByLabel("Owner", { exact: true }).selectOption(owner.id);
  await press(page, "Add action");
  const action = actions(page).getByRole("listitem").filter({ hasText: "Roll back the deploy" });
  await expect(action).toContainText(`Owner: ${owner.name}`);
  const status = page.getByLabel("Status of: Roll back the deploy");
  await expect(status).toHaveValue("todo");
  // As a person would: the drop-down has focus when the choice is made.
  await status.focus();
  await status.selectOption("done");
  const done = actions(page).getByRole("button", { name: "1 done" });
  await expect(done).toBeFocused();
  await expect(action).toBeHidden();
  await done.click();
  await expect(status).toHaveValue("done");

  const address = `${baseURL}/api/health?from=note`;
  await textbox(page, "Note or link").fill("Paged the database team");
  await press(page, "Add to timeline");
  await expect(timeline(page).first()).toContainText("Paged the database team");
  await textbox(page, "Note or link").fill(address);
  await press(page, "Add to timeline");

  await expect(timeline(page)).toContainText([
    address,
    "Paged the database team",
    "Roll back the deploy: To do to Done",
    `Action added: Roll back the deploy (${owner.name})`,
    "Outcome of Restarted payments: Unknown to Worked",
    "Attempted fix added: Restarted payments",
    "Current understanding changed",
    "Impact changed",
    "Incident declared as SEV3",
  ]);
  for (const entry of await timeline(page).all()) {
    await expect(entry).toContainText(member.name);
    await expect(entry.locator("time")).toHaveText(STAMP);
  }
  const change = timeline(page).filter({ hasText: "Impact changed" });
  await expect(change.getByText("A third of checkouts fail")).toBeHidden();
  await change.getByText("Show change").click();
  await expect(change).toContainText("Before(empty)AfterA third of checkouts fail");

  const [opened] = await Promise.all([
    page.context().waitForEvent("page"),
    timeline(page).getByRole("link", { name: address }).click(),
  ]);
  await expect(opened).toHaveURL(address);
  expect(await opened.evaluate(() => window.opener)).toBeNull();
});

const top = async (locator: Locator) => (await locator.boundingBox())!;

test("F04-TC21 E2E-06 a viewer catches up and watches", async ({ browser, isMobile }) => {
  test.setTimeout(90_000);
  const member = await createNamedUser("Mia");
  const owner = await createNamedUser("Omar");
  const viewer = await createNamedUser("Vic", "viewer");
  const incident = await filledIncident(member, owner);
  const path = `/incidents/${incident.id}`;
  const watching = await open(browser, viewer, path);

  // Nothing has been opened or clicked.
  await expect(impact(watching).getByText("Checkout fails for some")).toBeVisible();
  await expect(understanding(watching).getByText("Pool exhausted")).toBeVisible();
  await expect(roles(watching).getByRole("group", { name: "Lead" })).toContainText(member.name);
  await expect(roles(watching).getByRole("group", { name: "Communications owner" })).toBeVisible();
  const openAction = actions(watching)
    .getByRole("listitem")
    .filter({ hasText: "Roll back the deploy" });
  await expect(openAction.getByText(`Owner: ${owner.name}`)).toBeVisible();
  await expect(actions(watching).getByText("Tell support")).toBeHidden();
  await expect(actions(watching).getByRole("button", { name: "1 done" })).toBeVisible();

  const bar = watching.getByRole("navigation", { name: "Jump to section" });
  const fixes = watching.getByRole("heading", { name: "Attempted fixes" });
  const history = watching.getByRole("heading", { name: "Timeline" });
  if (isMobile) {
    for (const [link, heading] of [
      ["Fixes tried", fixes],
      ["Timeline", history],
      ["Actions", watching.getByRole("heading", { name: "Actions" })],
    ] as const) {
      await bar.getByRole("link", { name: link }).click();
      await expect(heading).toBeInViewport();
      // The bar has stayed, and the heading is clear of it.
      await expect(bar).toBeInViewport();
      await expect
        .poll(async () => (await top(heading)).y - (await top(bar)).y - (await top(bar)).height)
        .toBeGreaterThanOrEqual(0);
    }
  } else {
    await expect(bar).toBeHidden();
    expect((await top(history)).x).toBeGreaterThan((await top(fixes)).x);
    await expect(history).toBeInViewport();
  }
  expect(
    await watching.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
  // Gone if the page is ever reloaded.
  await watching.evaluate(() => Object.assign(window, { notReloaded: true }));

  const editor = await open(browser, member, path);
  await saveText(editor, "Impact", "All checkouts fail");
  await editor.getByLabel("Status of: Roll back the deploy").selectOption("in_progress");

  await expect(impact(watching)).toContainText("All checkouts fail", LIVE);
  await expect(openAction).toContainText("Status: In progress", LIVE);
  expect(await watching.evaluate(() => "notReloaded" in window)).toBe(true);
});

test("F04-TC22 E2E-07 two members change impact and an action at once", async ({ browser }) => {
  test.setTimeout(120_000);
  const first = await createNamedUser("Mia");
  const second = await createNamedUser("Theo");
  const incident = await createTestIncident(first);
  await addAction(first, incident.id, { description: "Roll back", ownerId: first.id });
  const path = `/incidents/${incident.id}`;
  const theirs = await open(browser, first, path);
  const mine = await open(browser, second, path);
  const box = textbox(mine, "Impact");
  const newer = impact(mine).getByRole("status");

  async function bothSaveImpact(theirText: string, myText: string) {
    await press(mine, "Edit impact");
    await box.fill(myText);
    await saveText(theirs, "Impact", theirText);
    await press(mine, "Save");
    await expect(newer).toContainText("Someone else changed this. The newer text is:");
    await expect(newer).toContainText(theirText);
    await expect(box).toHaveValue(myText);
  }

  await bothSaveImpact("Theirs first", "Mine first");
  await press(mine, "Save mine");
  await expect(box).toHaveCount(0);
  await expect(impact(mine)).toContainText("Mine first");
  await expect(impact(theirs)).toContainText("Mine first", LIVE);

  await bothSaveImpact("Theirs second", "Mine second");
  await press(mine, "Discard mine");
  await mine.getByRole("alertdialog").getByRole("button", { name: "Discard" }).click();
  await expect(box).toHaveCount(0);
  await expect(impact(mine)).toContainText("Theirs second");
  await expect(impact(mine)).not.toContainText("Mine second");

  const status = mine.getByLabel("Status of: Roll back");
  const theirStatus = theirs.getByLabel("Status of: Roll back");
  const stored = () => getDb().action.findFirstOrThrow({ where: { incidentId: incident.id } });
  const warning = (to: string, chose: string) =>
    actions(mine).getByText(`Someone else changed this to ${to}. You chose ${chose}.`);

  // Theirs moves the action into the folded group, and the question must survive that.
  await status.focus();
  await theirStatus.selectOption("done");
  await expect.poll(stored).toMatchObject({ status: "done" });
  await status.selectOption("in_progress");
  // The count shows that the action has moved; the warning is still there.
  await expect(actions(mine).getByRole("button", { name: "1 done" })).toBeVisible();
  await expect(warning("Done", "In progress")).toBeVisible();
  await press(mine, "Use mine");
  await expect(status).toHaveValue("in_progress");
  await expect(warning("Done", "In progress")).toBeHidden();
  await expect.poll(stored).toMatchObject({ status: "in_progress", version: 3 });

  await expect(theirStatus).toHaveValue("in_progress", LIVE);
  await status.focus();
  await theirStatus.click();
  await theirStatus.selectOption("todo");
  await expect.poll(stored).toMatchObject({ status: "todo" });
  await status.selectOption("done");
  await expect(warning("To do", "Done")).toBeVisible();
  await press(mine, "Keep theirs");
  await expect(warning("To do", "Done")).toBeHidden();
  await expect(status).toHaveValue("todo");
  await expect.poll(stored).toMatchObject({ status: "todo", version: 4 });
});

test("F04-TC22 an action marked done elsewhere does not take focus away", async ({ browser }) => {
  test.setTimeout(90_000);
  const first = await createNamedUser("Mia");
  const second = await createNamedUser("Theo");
  const incident = await createTestIncident(first);
  await addAction(first, incident.id, { description: "Roll back", ownerId: first.id });
  const path = `/incidents/${incident.id}`;
  const theirs = await open(browser, first, path);
  const mine = await open(browser, second, path);
  const status = mine.getByLabel("Status of: Roll back");
  const done = actions(mine).getByRole("button", { name: "1 done" });

  await status.focus();
  await theirs.getByLabel("Status of: Roll back").selectOption("done");
  await expect(done).toBeVisible(LIVE);
  await expect(status).toHaveValue("done");
  await expect(status).toBeFocused();

  // It folds away once focus leaves it.
  await textbox(mine, "New action").focus();
  await expect(status).toBeHidden();
});

// Verdana is as wide as the font that Linux falls back to, where the links need a second row.
for (const font of ["system-ui", "Verdana, 'DejaVu Sans'"]) {
  test(`F04 all the jump links fit on a narrow phone in ${font}`, async ({ browser }) => {
    const member = await createNamedUser("Mia");
    const incident = await createTestIncident(member);
    const page = await open(browser, member, `/incidents/${incident.id}`);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.addStyleTag({ content: `body { font-family: ${font} !important; }` });
    const bar = page.getByRole("navigation", { name: "Jump to section" });
    for (const link of await bar.getByRole("link").all()) {
      await expect(link).toBeInViewport({ ratio: 1 });
    }
    expect(await bar.evaluate((nav) => nav.scrollWidth - nav.clientWidth)).toBe(0);
    // Even with a taller bar, a heading jumped to stays clear of it.
    await bar.getByRole("link", { name: "Timeline" }).click();
    const heading = page.getByRole("heading", { name: "Timeline" });
    await expect(heading).toBeInViewport();
    await expect
      .poll(async () => (await top(heading)).y - (await top(bar)).y - (await top(bar)).height)
      .toBeGreaterThanOrEqual(0);
  });
}

test("F04-TC23 E2E-04 free-text fields show the secrets warning", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  const page = await open(browser, member, "/incidents/new");
  const title = page.getByLabel("Title");
  const warned = async (field: Locator) => {
    await expect(field).toHaveAccessibleDescription(new RegExp(WARNING));
    const id = (await field.getAttribute("aria-describedby"))!.split(" ")[0];
    await expect(page.locator(`[id="${id}"]`).getByText(WARNING)).toBeVisible();
  };
  await warned(title);
  await press(page, "Declare incident");
  await expect(title).toHaveAttribute("aria-invalid", "true");
  await warned(title);
  await title.fill("Typing");
  await warned(title);

  await page.goto(`/incidents/${incident.id}`);
  await expect(page.locator("main time").first()).toHaveText(/\d/);
  for (const label of ["Impact", "Current understanding"] as const) {
    await press(page, `Edit ${label.toLowerCase()}`);
    const field = textbox(page, label);
    await warned(field);
    await field.fill("x".repeat(5001));
    await warned(field);
    await press(page, "Save");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await warned(field);
    await press(page, "Cancel");
    await page.getByRole("alertdialog").getByRole("button", { name: "Discard" }).click();
  }
  for (const [label, button] of [
    ["What was tried", "Add fix"],
    ["New action", "Add action"],
    ["Note or link", "Add to timeline"],
  ]) {
    const field = textbox(page, label);
    await warned(field);
    await press(page, button);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toBeFocused();
    await warned(field);
    await field.fill("Typing");
    await warned(field);
  }
});

test("F04 E2E-03 a deactivated member's note is refused and earlier ones keep their name", async ({
  browser,
}) => {
  const { user: admin } = await createTestUser({ role: "admin" });
  const second = await createNamedUser("Sam");
  const incident = await createTestIncident(second);
  const path = `/incidents/${incident.id}`;
  const page = await open(browser, second, path);
  await textbox(page, "Note or link").fill("Before being removed");
  await press(page, "Add to timeline");
  await expect(timeline(page).first()).toContainText("Before being removed");
  await textbox(page, "Note or link").fill("After being removed");
  // Otherwise the page's own check may end the session before the note is sent.
  await page.route("**/revision", (route) => route.abort());

  const adminPage = await newPerson(browser);
  await signIn(adminPage, admin.email);
  await adminPage.goto("/users");
  const row = adminPage.getByRole("row").filter({ hasText: second.email });
  await row.getByRole("button", { name: "Deactivate" }).click();
  await adminPage.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(row).toContainText("Deactivated");

  await press(page, "Add to timeline");
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent(path)}`, LIVE);
  await submitSignIn(page, second.email);
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();

  await adminPage.goto(path);
  await expect(timeline(adminPage).first()).toContainText("Before being removed");
  await expect(timeline(adminPage).first()).toContainText(second.name);
  await expect(adminPage.getByText("After being removed")).toHaveCount(0);
});
