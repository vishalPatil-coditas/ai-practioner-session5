// The Playwright config runs this file before the others, while there are no incidents.
import { expect, test } from "@playwright/test";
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
