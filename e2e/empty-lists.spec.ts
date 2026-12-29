// The Playwright config runs this file before the others, while there are no incidents.
import { expect, test } from "@playwright/test";
import { watchRefetches } from "./helpers/incidents";
import { createTestUser, newPerson, signIn } from "./helpers/users";

test("F02-TC18 empty incident lists offer declaring to members only", async ({ browser }) => {
  for (const role of ["member", "viewer"] as const) {
    const { user } = await createTestUser({ role });
    const page = await newPerson(browser);
    await signIn(page, user.email);
    await page.goto("/incidents");
    await expect(page.getByText("No open incidents.")).toBeVisible();
    await expect(page.getByText("No resolved incidents.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Declare an incident" })).toHaveCount(
      role === "member" ? 1 : 0,
    );
    await expect(page.getByRole("link", { name: "Declare incident" })).toHaveCount(
      role === "member" ? 1 : 0,
    );
  }
});

// Here, because only while there are no incidents does nothing else move the list's token.
test("F03-TC07 an unchanged incidents list is checked but not refetched", async ({ browser }) => {
  test.setTimeout(90_000);
  const { user } = await createTestUser({ role: "viewer" });
  const page = await newPerson(browser);
  await signIn(page, user.email);
  await page.goto("/incidents");
  await expect(page.getByText("No open incidents.")).toBeVisible();
  const seen = watchRefetches(page);

  await expect.poll(() => seen.checks, { timeout: 60_000 }).toBeGreaterThanOrEqual(3);
  expect(seen.refetches).toBe(0);
});
