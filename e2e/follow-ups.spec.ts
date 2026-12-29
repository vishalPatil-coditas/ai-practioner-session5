// The postmortem screen is F07, so follow-ups are created through the API.
import { execFileSync } from "node:child_process";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import { dateInZone, toDbDate } from "@/server/followups/dates";
import { createNamedUser, createTestIncident } from "./helpers/incidents";
import { mailTo, waitForMail } from "./helpers/mail";
import { newPerson, signIn } from "./helpers/users";

/** The longest a change may take to show up (NFR-01). */
const LIVE = { timeout: 30_000 };
const OVERDUE_DAY = "2020-01-05";
const FUTURE_DAY = "2099-01-08";

type NamedUser = Awaited<ReturnType<typeof createNamedUser>>;

async function personAt(browser: Browser, user: NamedUser, path: string): Promise<Page> {
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await page.goto(path);
  return page;
}

/** A write to the API as the person signed in on `page`. */
async function write(page: Page, method: "post" | "patch", path: string, data: object = {}) {
  const origin = new URL(page.url()).origin;
  const response = await page.request[method](path, { data, headers: { origin } });
  expect(response.ok()).toBe(true);
  return response.json();
}

/** An incident with a postmortem, which its first resolve creates. */
async function postmortem(page: Page, author: NamedUser, title: string, isPractice = false) {
  const { id } = await createTestIncident(author, { title, isPractice });
  await write(page, "post", `/api/incidents/${id}/resolve`);
  return id;
}

async function addFollowUp(
  page: Page,
  incidentId: string,
  owner: NamedUser,
  description: string,
  dueDate: string,
): Promise<string> {
  const path = `/api/incidents/${incidentId}/postmortem/follow-ups`;
  const body = { description, ownerId: owner.id, dueDate };
  return (await write(page, "post", path, body)).followUp.id;
}

const row = (page: Page, description: string) =>
  page.getByRole("row").filter({ hasText: description });

/** Marks the document, to tell later that it was not loaded again. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { sameDocument: true }));
const marked = (page: Page) => page.evaluate(() => "sameDocument" in window);

test("F08-TC08 a follow-up is marked done from its row", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const viewer = await createNamedUser("Vic", "viewer");
  const tag = member.id.slice(-6);
  const [late, later] = [`Alert on a stopped worker ${tag}`, `Document the restart ${tag}`];
  const page = await personAt(browser, member, "/incidents");
  const incidentId = await postmortem(page, member, `Delayed emails ${tag}`);
  const followUpId = await addFollowUp(page, incidentId, member, late, OVERDUE_DAY);
  await addFollowUp(page, incidentId, member, later, FUTURE_DAY);

  await page.getByRole("link", { name: "Follow-ups" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Follow-ups");
  await expect(
    page.getByText(/^\d+% closed by their due date \(\d+ of \d+ past due/),
  ).toBeVisible();
  await expect(row(page, late)).toContainText(`Delayed emails ${tag}`);
  await expect(row(page, late)).toContainText(member.name);
  await expect(row(page, late)).toContainText("5 Jan 2020");
  await expect(row(page, late)).toContainText("Overdue");
  await expect(row(page, later)).toContainText("Open");
  await expect(row(page, later)).not.toContainText("Practice");

  await page.getByRole("button", { name: `Mark done: ${late}` }).click();
  await expect(row(page, late)).toContainText(/Done \d{1,2} [A-Z][a-z]{2} \d{4}/);
  await expect(row(page, late).getByText("Marked done")).toBeFocused();
  await expect(page.getByRole("button", { name: `Mark done: ${late}` })).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Mark done: ${later}` })).toBeVisible();

  // 20:00 UTC is already the next day in the team time zone.
  const completedAt = new Date("2026-03-01T20:00:00Z");
  await getDb().followUp.update({ where: { id: followUpId }, data: { completedAt } });
  await page.reload();
  await expect(row(page, late)).toContainText("Done 2 Mar 2026");

  const reader = await personAt(browser, viewer, "/follow-ups");
  await expect(row(reader, later)).toContainText("Open");
  await expect(reader.locator("main button")).toHaveCount(0);
  await expect(reader.getByRole("columnheader", { name: "Action" })).toHaveCount(0);

  // The page it opens is F07's.
  await page.getByRole("link", { name: late }).click();
  await expect(page).toHaveURL(`/incidents/${incidentId}/postmortem`);
});

test("F08-TC23 a practice follow-up carries the badge and sends no reminder", async ({
  browser,
}) => {
  const member = await createNamedUser("Mia");
  const drillOwner = await createNamedUser("Dee");
  const realOwner = await createNamedUser("Rae");
  const tag = member.id.slice(-6);
  const page = await personAt(browser, member, "/incidents");
  const drill = await postmortem(page, member, `Drill ${tag}`, true);
  const real = await postmortem(page, member, `Checkout ${tag}`);
  const today = dateInZone(new Date(), process.env.TEAM_TIME_ZONE!);
  await addFollowUp(page, drill, drillOwner, `Practise the rollback ${tag}`, today);
  await addFollowUp(page, real, realOwner, `Add a check ${tag}`, today);

  await page.goto("/follow-ups");
  await expect(row(page, `Practise the rollback ${tag}`)).toContainText("Practice");
  await expect(row(page, `Add a check ${tag}`)).not.toContainText("Practice");

  execFileSync("npx", ["tsx", "src/jobs/run.ts"], { stdio: "pipe", env: process.env });
  const reminder = await waitForMail(realOwner.email);
  expect(reminder.subject).toBe(`Follow-up due: Add a check ${tag}`);
  expect(await mailTo(drillOwner.email)).toHaveLength(0);
});

test("F08-TC24 the list follows other people's work and the date", async ({ browser }) => {
  test.setTimeout(150_000);
  const member = await createNamedUser("Mia");
  const other = await createNamedUser("Sam");
  const tag = member.id.slice(-6);
  const [first, second] = [`Restart steps ${tag}`, `Capacity check ${tag}`];
  const colleague = await personAt(browser, other, "/incidents");
  const incidentId = await postmortem(colleague, other, `Slow search ${tag}`);
  const firstId = await addFollowUp(colleague, incidentId, member, first, FUTURE_DAY);

  const page = await personAt(browser, member, "/follow-ups");
  await expect(row(page, first)).toContainText("Open");
  await mark(page);

  const secondId = await addFollowUp(colleague, incidentId, member, second, FUTURE_DAY);
  const path = `/api/incidents/${incidentId}/postmortem/follow-ups/${firstId}`;
  await write(colleague, "patch", path, { done: true, version: 1 });
  await expect(row(page, second)).toContainText("Open", LIVE);
  await expect(row(page, first)).toContainText("Done", LIVE);

  // Set directly, so that no revision rises, as when only the date has changed.
  await getDb().followUp.update({
    where: { id: secondId },
    data: { dueDate: toDbDate(OVERDUE_DAY) },
  });
  await expect(row(page, second)).toContainText("Overdue", LIVE);

  await page.context().setOffline(true);
  await expect(page.getByText(/^Not updating\. Last updated \d{2}:\d{2}$/)).toBeVisible(LIVE);
  await expect(page.getByText(/^Not updating · last updated \d{2}:\d{2}$/)).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByText(/Not updating/)).toHaveCount(0, LIVE);
  await expect(row(page, second)).toContainText("Overdue");
  expect(await marked(page)).toBe(true);
});

const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const button = (page: Page, description: string) =>
  page.getByRole("button", { name: `Mark done: ${description}` });

/**
 * Puts a row at the top of the window, and says where it is from then on. The offset shows
 * whether the reader has been moved, whatever the browser does to the scroll position itself.
 */
async function hold(page: Page, description: string) {
  const offset = () =>
    row(page, description).evaluate((element) => Math.round(element.getBoundingClientRect().top));
  await row(page, description).evaluate((element) => element.scrollIntoView());
  expect(await scrolled(page)).toBeGreaterThan(0);
  return offset;
}

test(
  "F08 marking done keeps the reader's place, unless it was done by keyboard",
  { tag: "@phone" },
  async ({ browser }, testInfo) => {
    test.setTimeout(90_000);
    const member = await createNamedUser("Mia");
    const tag = member.id.slice(-6);
    const page = await personAt(browser, member, "/incidents");
    const incidentId = await postmortem(page, member, `Long list ${tag}`);
    // Due before anything else, and apart from the other browser's run, so that these stay
    // together at the head of the list and their done rows end up far below.
    const year = testInfo.project.name === "phone" ? 1998 : 2000;
    const [above, tapped] = [`Above ${tag}`, `Tapped ${tag}`];
    const [taken, keyed] = [`Taken ${tag}`, `Keyed ${tag}`];
    await addFollowUp(page, incidentId, member, above, `${year}-01-01`);
    await addFollowUp(page, incidentId, member, tapped, `${year}-01-02`);
    const takenId = await addFollowUp(page, incidentId, member, taken, `${year}-01-03`);
    await addFollowUp(page, incidentId, member, keyed, `${year}-01-04`);
    for (let i = 0; i < 12; i++) {
      await addFollowUp(page, incidentId, member, `Filler ${i} ${tag}`, `${year}-01-05`);
    }
    await page.goto("/follow-ups");
    const marked = row(page, tapped).getByText("Marked done");

    let offset = await hold(page, above);
    await button(page, tapped).click();
    await expect(marked).toBeFocused();
    await expect(marked).not.toBeInViewport();
    expect(await offset()).toBeCloseTo(0, 0);

    // Someone else finishes the one whose button has focus.
    offset = await hold(page, above);
    await button(page, taken).focus();
    const path = `/api/incidents/${incidentId}/postmortem/follow-ups/${takenId}`;
    await write(page, "patch", path, { done: true, version: 1 });
    const already = row(page, taken).getByText("This follow-up was already done.");
    await expect(already).toBeFocused(LIVE);
    expect(await offset()).toBeCloseTo(0, 0);

    await button(page, keyed).press("Enter");
    await expect(row(page, keyed).getByText("Marked done")).toBeFocused();
    await expect(row(page, keyed).getByText("Marked done")).toBeInViewport();
  },
);

test(
  "F08 a long unbroken owner name does not widen a phone screen",
  { tag: "@phone" },
  async ({ browser }) => {
    const member = await createNamedUser("Mia");
    const owner = await createNamedUser("W".repeat(63));
    const tag = member.id.slice(-6);
    const page = await personAt(browser, member, "/incidents");
    const incidentId = await postmortem(page, member, `Long name ${tag}`);
    await addFollowUp(page, incidentId, owner, `Wrap the owner ${tag}`, FUTURE_DAY);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/follow-ups");

    await expect(row(page, `Wrap the owner ${tag}`)).toContainText(owner.name);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  },
);
