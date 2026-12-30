import { expect, type Page } from "@playwright/test";
import type { Severity } from "@/lib/incidents";
import { getDb } from "@/server/db";
import { createTestUser } from "./users";

export { createTestIncident } from "../../tests/helpers/incidents";

/** A user with a name of their own, to tell people apart on screen. */
export async function createNamedUser(name: string, role: "member" | "viewer" = "member") {
  const { user } = await createTestUser({ role });
  const unique = `${name} ${user.id.slice(-6)}`;
  await getDb().user.update({ where: { id: user.id }, data: { name: unique } });
  return { ...user, name: unique };
}

/** Declares through the screen and waits for the incident's page. */
export async function declareIncident(
  page: Page,
  { title, severity, practice }: { title: string; severity: Severity; practice?: boolean },
) {
  await page.getByRole("link", { name: "Declare incident" }).first().click();
  // The list's search and severity filter have labels that match the ones below.
  await expect(page).toHaveURL("/incidents/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Severity").selectOption(severity);
  if (practice) await page.getByLabel("Practice incident").check();
  await page.getByRole("button", { name: "Declare incident" }).click();
  await expect(page).toHaveURL(/\/incidents\/(?!new$)\w+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
}

/** Opens the dialog, picks a level and confirms. */
export async function changeSeverity(page: Page, severity: Severity) {
  await page.getByRole("button", { name: "Change severity" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByLabel("New severity").selectOption(severity);
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
}

/** Counts, from now on, a live page's checks and the times it asks for its server data again. */
export function watchRefetches(page: Page) {
  const seen = { checks: 0, refetches: 0 };
  const { pathname } = new URL(page.url());
  page.on("request", (request) => {
    const url = new URL(request.url());
    const headers = request.headers();
    if (url.pathname.endsWith("/revision")) seen.checks++;
    // Link prefetches are not refreshes.
    if (url.pathname === pathname && headers.rsc && !headers["next-router-prefetch"]) {
      seen.refetches++;
    }
  });
  return seen;
}

export const roles = (page: Page) => page.getByRole("region", { name: "Roles" });

export const severityOnScreen = (page: Page) =>
  roles(page).getByRole("group", { name: "Severity" });

export const timeline = (page: Page) =>
  page.getByRole("region", { name: "Timeline" }).getByRole("listitem");

export const statusUpdates = (page: Page) => page.getByRole("region", { name: "Status updates" });

/** Posts through the composer and waits for the update to be listed. */
export async function postThroughComposer(page: Page, text: string) {
  const box = page.getByRole("textbox", { name: "New update" });
  await box.fill(text);
  await statusUpdates(page).getByRole("button", { name: /^Post/ }).click();
  await expect(statusUpdates(page).getByRole("listitem").first()).toContainText(text);
  await expect(box).toHaveValue("");
}
