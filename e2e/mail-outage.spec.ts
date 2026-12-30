// The Playwright config runs this file after all the others: it makes every send fail.
import { expect, test } from "@playwright/test";
import { getDb } from "@/server/db";
import {
  createNamedUser,
  createTestIncident,
  postThroughComposer,
  statusUpdates,
} from "./helpers/incidents";
import { runJob } from "./helpers/job";
import { mailTo } from "./helpers/mail";
import { createTestUser, newPerson, signIn } from "./helpers/users";

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";

/** How many in a hundred sends the mail catcher refuses. */
async function failSending(percent: number) {
  const response = await fetch(`${MAILPIT_URL}/api/v1/chaos`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ Sender: { ErrorCode: 451, Probability: percent } }),
  });
  if (!response.ok) throw new Error("The mail catcher needs MP_ENABLE_CHAOS=true.");
}

test.afterEach(() => failSending(0));

test("F06-TC18 E2E-14 an update survives the email service being down", async ({ browser }) => {
  test.setTimeout(120_000);
  const member = await createNamedUser("Mia");
  const subscriber = await createNamedUser("Sue", "viewer");
  const leaver = await createNamedUser("Lee", "viewer");
  const { user: admin } = await createTestUser({ role: "admin" });
  const title = `Outage ${member.id.slice(-6)}`;
  const incident = await createTestIncident(member, { title, severity: "SEV1" });
  const page = await newPerson(browser);
  await signIn(page, member.email);
  await page.goto(`/incidents/${incident.id}`);
  const rows = (where: object) =>
    getDb().emailDelivery.count({ where: { incidentId: incident.id, ...where } });
  const mails = async (address: string) =>
    (await mailTo(address)).filter((mail) => mail.Subject.includes(title)).length;

  await failSending(100);
  const text = "Sign-in is failing for everyone.";
  await postThroughComposer(page, text);
  await expect(statusUpdates(page).getByRole("listitem")).toContainText(member.name);
  await page.goto("/status");
  await expect(page.getByRole("article").filter({ hasText: title })).toContainText(text);

  // Every first send has been tried and given back before anything else changes.
  await expect.poll(() => rows({ attempts: 0 }), { timeout: 60_000 }).toBe(0);
  await expect.poll(() => rows({ claimedUntil: { not: null } }), { timeout: 60_000 }).toBe(0);
  expect(await rows({ sentAt: { not: null } })).toBe(0);
  expect(await rows({ userId: leaver.id })).toBe(1);

  const users = await newPerson(browser);
  await signIn(users, admin.email);
  await users.goto("/users");
  const row = users.getByRole("row").filter({ hasText: leaver.email });
  await row.getByRole("button", { name: "Deactivate" }).click();
  await users.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
  await expect(row).toContainText("Deactivated");

  await failSending(0);
  await runJob();
  await expect.poll(() => mails(subscriber.email)).toBe(1);
  expect(await mails(leaver.email)).toBe(0);
  expect(await rows({ userId: leaver.id, cancelledAt: { not: null } })).toBe(1);

  await runJob();
  expect(await mails(subscriber.email)).toBe(1);
});
