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

export const roles = (page: Page) => page.getByRole("region", { name: "Roles" });

export const severityOnScreen = (page: Page) =>
  roles(page).getByRole("group", { name: "Severity" });

export const timeline = (page: Page) =>
  page.getByRole("region", { name: "Timeline" }).getByRole("listitem");
