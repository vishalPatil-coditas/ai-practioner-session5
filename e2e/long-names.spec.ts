import { expect, type Page, test } from "@playwright/test";
import { getDb } from "@/server/db";
import { addAction } from "@/server/incidents/actions";
import { addAttempt } from "@/server/incidents/attempts";
import { assignCommsOwner } from "@/server/incidents/service";
import { postStatusUpdate } from "@/server/status/post-update";
import { createNamedUser, createTestIncident, roles } from "./helpers/incidents";
import { newPerson, signIn } from "./helpers/users";

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test(
  "a long unbroken name does not widen the incidents list or an incident page on a phone",
  { tag: "@phone" },
  async ({ browser }) => {
    // Close to the longest name the app takes, with nowhere to break it.
    const long = await createNamedUser("W".repeat(90));
    const member = await createNamedUser("Mia");
    const incident = await createTestIncident(long, { title: `Names ${member.id.slice(-6)}` });
    const { id } = incident;
    await assignCommsOwner(long, id, { commsOwnerId: long.id, version: 1 });
    await addAttempt(long, id, { description: "Restarted", outcome: "unknown" });
    await addAction(long, id, { description: "Roll back", ownerId: long.id });
    await postStatusUpdate(long, id, { body: "We are rolling back." });

    const viewer = await createNamedUser("Vic", "viewer");
    for (const user of [member, viewer]) {
      const page = await newPerson(browser);
      await page.setViewportSize({ width: 360, height: 740 });
      await signIn(page, user.email);

      await page.goto("/incidents");
      await expect(page.getByRole("row").filter({ hasText: incident.title })).toContainText(
        long.name,
      );
      expect(await overflow(page)).toBe(0);

      await page.goto(`/incidents/${id}`);
      await expect(page.getByRole("region", { name: "Status updates" })).toContainText(long.name);
      await expect(roles(page)).toContainText(long.name);
      expect(await overflow(page)).toBe(0);
    }

    // The question after a clash names both choices.
    const page = await newPerson(browser);
    await page.setViewportSize({ width: 360, height: 740 });
    await signIn(page, member.email);
    await page.goto(`/incidents/${id}`);
    const lead = roles(page).getByLabel("Lead");
    await expect(lead).toHaveValue(long.id);
    await lead.focus();
    await getDb().incident.update({ where: { id }, data: { leadVersion: 2 } });
    await lead.selectOption(member.id);
    await expect(roles(page).getByRole("button", { name: "Keep theirs" })).toBeVisible();
    expect(await overflow(page)).toBe(0);

    // And a failed save names what was not saved.
    await roles(page).getByRole("button", { name: "Use mine" }).click();
    await expect
      .poll(async () => (await getDb().incident.findUniqueOrThrow({ where: { id } })).leadId)
      .toBe(member.id);
    await expect(roles(page)).not.toContainText("Someone else changed this");
    await page.route(`**/api/incidents/${id}`, (route) => route.abort());
    await lead.selectOption(long.id);
    await expect(roles(page).getByRole("button", { name: "Retry" })).toBeVisible();
    expect(await overflow(page)).toBe(0);
  },
);
