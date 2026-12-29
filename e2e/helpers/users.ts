import { randomInt } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";
import { TEST_PASSWORD } from "../../tests/helpers/users";

export { createTestUser, TEST_PASSWORD, uniqueEmail } from "../../tests/helpers/users";

/**
 * A page in its own browser context, which is one person. Each gets its own client address, so
 * rate limits of one test do not affect another.
 */
export async function newPerson(
  browser: Browser,
  options: Parameters<Browser["newContext"]>[0] = {},
): Promise<Page> {
  const address = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
  const context = await browser.newContext({
    ...options,
    extraHTTPHeaders: { "x-forwarded-for": address },
  });
  return context.newPage();
}

export async function submitSignIn(page: Page, email: string, password = TEST_PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Signs in through the screen and waits for the landing page. */
export async function signIn(page: Page, email: string, password = TEST_PASSWORD) {
  await page.goto("/sign-in");
  await submitSignIn(page, email, password);
  await expect(page.getByRole("banner")).toBeVisible();
}
