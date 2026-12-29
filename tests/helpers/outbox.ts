import { getDb } from "@/server/db";
import { createTestUser } from "./users";

export const deliveries = () =>
  getDb().emailDelivery.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] });

export const deliveryTo = (userId: string) =>
  getDb().emailDelivery.findFirstOrThrow({ where: { userId } });

export async function setStatusEmails(userId: string, statusEmails: boolean): Promise<void> {
  await getDb().user.update({ where: { id: userId }, data: { statusEmails } });
}

export async function deactivate(userId: string): Promise<void> {
  await getDb().user.update({ where: { id: userId }, data: { banned: true } });
}

/** An admin, a member and a viewer, all subscribed. */
export async function createSubscribers() {
  return {
    admin: await createTestUser({ role: "admin" }),
    member: await createTestUser(),
    viewer: await createTestUser({ role: "viewer" }),
  };
}
