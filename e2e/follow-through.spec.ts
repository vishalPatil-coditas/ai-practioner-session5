// The Playwright config runs this file after all the others, and it starts by emptying the
// database: the on-time share counts every follow-up there is.
import { expect, type Page, test } from "@playwright/test";
import { formatDay } from "@/components/follow-ups/follow-up-status";
import { getDb } from "@/server/db";
import { dateInZone, fromDbDate, previousDay, toDbDate } from "@/server/followups/dates";
import { resolveIncident } from "@/server/incidents/resolve";
import { resetDb } from "../tests/helpers/db";
import { createNamedUser, createTestIncident } from "./helpers/incidents";
import { runJob } from "./helpers/job";
import { mailTo } from "./helpers/mail";
import { createTestUser, newPerson, signIn } from "./helpers/users";

const DAY_MS = 24 * 60 * 60 * 1000;

const row = (page: Page, description: string) =>
  page.getByRole("row").filter({ hasText: description });
const block = (page: Page) => page.getByRole("region", { name: "Follow-ups" });
const description = (page: Page) => page.getByRole("textbox", { name: "New follow-up" });

/** As if a day had gone by: every due date and completion moves one day into the past. */
async function passOneDay() {
  const db = getDb();
  for (const { id, dueDate, completedAt } of await db.followUp.findMany()) {
    await db.followUp.update({
      where: { id },
      data: {
        dueDate: toDbDate(previousDay(fromDbDate(dueDate))),
        completedAt: completedAt && new Date(completedAt.getTime() - DAY_MS),
      },
    });
  }
}

test("F08-TC26 E2E-11 follow through", async ({ browser }) => {
  test.setTimeout(150_000);
  await resetDb();
  const member = await createNamedUser("Mia");
  const { user: admin } = await createTestUser({ role: "admin" });
  const owner = {
    today: await createNamedUser("Tara"),
    yesterday: await createNamedUser("Yusuf"),
    tomorrow: await createNamedUser("Lars"),
    leaver: await createNamedUser("Lee"),
    quick: await createNamedUser("Quinn"),
  };
  const task = {
    today: "Alert on a stopped worker",
    yesterday: "Document the restart",
    tomorrow: "Add a capacity check",
    leaver: "Rotate the pager",
    quick: "Close the runbook gap",
  };
  const keys = Object.keys(task) as (keyof typeof task)[];
  const today = dateInZone(new Date(), process.env.TEAM_TIME_ZONE!);
  const tomorrow = fromDbDate(new Date(toDbDate(today).getTime() + DAY_MS));
  const due = {
    today,
    yesterday: previousDay(today),
    tomorrow,
    leaver: today,
    quick: today,
  };
  const incident = await createTestIncident(member, { title: "Delayed emails" });
  await resolveIncident(member, incident.id);
  /** How many emails each owner has had. All of them are reminders: nothing else is sent here. */
  const reminders = async () =>
    Object.fromEntries(
      await Promise.all(keys.map(async (key) => [key, (await mailTo(owner[key].email)).length])),
    );

  const page = await newPerson(browser);
  await signIn(page, member.email);
  await page.goto(`/incidents/${incident.id}/postmortem`);
  const add = block(page).getByRole("button", { name: "Add follow-up" });

  // Without an owner and a due date it is refused.
  await description(page).fill(task.today);
  await add.click();
  await expect(block(page).getByText("Choose an active member.")).toBeVisible();
  await expect(block(page).getByText("Enter a real date as YYYY-MM-DD.")).toBeVisible();
  await expect(description(page)).toHaveValue(task.today);
  await expect(block(page).getByText("No follow-ups yet")).toBeVisible();
  expect(await getDb().followUp.count()).toBe(0);

  for (const key of keys) {
    await description(page).fill(task[key]);
    await block(page).getByLabel("Owner").selectOption(owner[key].id);
    await block(page).getByLabel("Due date").fill(due[key]);
    await add.click();
    await expect(block(page).getByRole("listitem").filter({ hasText: task[key] })).toBeVisible();
    await expect(description(page)).toHaveValue("");
  }

  const users = await newPerson(browser);
  await signIn(users, admin.email);
  await users.goto("/users");
  const leaver = row(users, owner.leaver.email);
  await leaver.getByRole("button", { name: "Deactivate" }).click();
  await users.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(leaver).toContainText("Deactivated");

  await page.goto("/follow-ups");
  for (const key of keys) {
    await expect(row(page, task[key])).toContainText(key === "yesterday" ? "Overdue" : "Open");
  }
  await expect(
    page.getByText("0% closed by their due date (0 of 1 past due, practice excluded)"),
  ).toBeVisible();

  await runJob();
  await runJob();
  expect(await reminders()).toEqual({
    today: 1,
    yesterday: 1,
    tomorrow: 0,
    leaver: 0,
    quick: 1,
  });

  for (const key of ["quick", "yesterday"] as const) {
    await page.getByRole("button", { name: `Mark done: ${task[key]}` }).click();
    await expect(row(page, task[key])).toContainText(`Done ${formatDay(today)}`);
  }

  await passOneDay();
  await runJob();
  await runJob();
  // The day-after reminder for the unfinished one, and the due one for what is now due today.
  expect(await reminders()).toEqual({
    today: 2,
    yesterday: 1,
    tomorrow: 1,
    leaver: 0,
    quick: 1,
  });
  const subjects = (await mailTo(owner.today.email)).map((mail) => mail.Subject);
  expect(subjects).toEqual([`Follow-up due: ${task.today}`, `Follow-up due: ${task.today}`]);

  await page.reload();
  for (const [key, state] of [
    ["today", "Overdue"],
    ["yesterday", `Done ${formatDay(previousDay(today))}`],
    ["tomorrow", "Open"],
    ["leaver", "Overdue"],
    ["quick", `Done ${formatDay(previousDay(today))}`],
  ] as const) {
    await expect(row(page, task[key])).toContainText(state);
  }
  // Only the one finished on its due date is on time. The one due today is not past due.
  await expect(
    page.getByText("25% closed by their due date (1 of 4 past due, practice excluded)"),
  ).toBeVisible();
});
