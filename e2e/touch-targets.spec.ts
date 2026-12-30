import { expect, test } from "@playwright/test";
import { addAction } from "@/server/incidents/actions";
import { addAttempt } from "@/server/incidents/attempts";
import { createNamedUser, createTestIncident } from "./helpers/incidents";
import { newPerson, signIn } from "./helpers/users";

// WebKit draws its own drop-downs, so this also runs on the phone project.
test("touch targets: drop-downs are at least 40px high", async ({ browser }) => {
  const member = await createNamedUser("Mia");
  const incident = await createTestIncident(member);
  await addAttempt(member, incident.id, { description: "Restarted", outcome: "unknown" });
  await addAction(member, incident.id, { description: "Roll back", ownerId: member.id });
  const page = await newPerson(browser);
  await signIn(page, member.email);
  await page.setViewportSize({ width: 375, height: 740 });

  for (const path of [`/incidents/${incident.id}`, "/incidents", "/incidents/new"]) {
    await page.goto(path);
    const selects = page.locator("main select");
    await expect(selects.first()).toBeVisible();
    for (const select of await selects.all()) {
      expect((await select.boundingBox())!.height).toBeGreaterThanOrEqual(40);
    }
  }
});
