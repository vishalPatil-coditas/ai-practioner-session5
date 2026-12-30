import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db";

/** Accepted the invite (so has a password) and is not deactivated. */
export const activeUserWhere = {
  banned: false,
  accounts: { some: { providerId: "credential", password: { not: null } } },
} satisfies Prisma.UserWhereInput;

export const activeMemberWhere = {
  ...activeUserWhere,
  role: { in: ["admin", "member"] },
} satisfies Prisma.UserWhereInput;

export function listActiveMembers(
  db: Prisma.TransactionClient = getDb(),
): Promise<{ id: string; name: string }[]> {
  return db.user.findMany({
    where: activeMemberWhere,
    select: { id: true, name: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}
